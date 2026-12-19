import { Inject, Injectable } from '@nestjs/common';
import type { ConversationDto, ConversationListDto, MessageDto, SendMessageInput, Topic } from '@ycyw/contracts';
import { and, asc, desc, eq, gt, isNull, type SQL } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { AppError } from '../app-error.js';
import type { Database } from '../database/client.js';
import { DATABASE } from '../database/database.module.js';
import { appUser, conversation, message } from '../database/schema.js';
import type { CurrentUser } from '../identity/identity.service.js';
import { ChatNotifier } from './chat.notifier.js';
import { canAssign, canRead, canWrite } from './conversation.rules.js';

const customer = alias(appUser, 'customer');
const advisor = alias(appUser, 'advisor');

/** Même réponse si la conversation n'existe pas ou appartient à un autre : on ne révèle rien. */
const notFound = () => new AppError('NOT_FOUND', 'Conversation introuvable.');

/** Actions du tchat. Chaque action vérifie le droit, écrit dans la base, puis prévient les navigateurs. */
@Injectable()
export class ChatService {
  constructor(
    @Inject(DATABASE) private readonly db: Database,
    private readonly notifier: ChatNotifier,
  ) {}

  async listConversations(user: CurrentUser): Promise<ConversationListDto> {
    if (user.role === 'CUSTOMER') {
      return { waiting: [], mine: await this.findConversations(eq(conversation.customerId, user.id), 'newest') };
    }
    return {
      waiting: await this.findConversations(eq(conversation.status, 'WAITING'), 'oldest'),
      mine: await this.findConversations(eq(conversation.advisorId, user.id), 'newest'),
    };
  }

  async openConversation(user: CurrentUser, topic: Topic): Promise<ConversationDto> {
    if (user.role !== 'CUSTOMER') throw new AppError('INVALID', 'Seul un client peut ouvrir une conversation.');
    const [created] = await this.db
      .insert(conversation)
      .values({ customerId: user.id, topic, locale: user.locale })
      .returning({ id: conversation.id });
    this.notifier.queueChanged();
    return this.getDto(created!.id);
  }

  async assignConversation(user: CurrentUser, id: string): Promise<ConversationDto> {
    const current = await this.findState(id);
    if (!current || user.role !== 'ADVISOR') throw notFound();

    // Deux conseillers peuvent cliquer au même instant. La condition « sans conseiller » est vérifiée
    // par la base au moment d'écrire : un seul des deux modifie la ligne.
    const changed = canAssign(user, current)
      ? await this.db
          .update(conversation)
          .set({ advisorId: user.id, status: 'OPEN' })
          .where(and(eq(conversation.id, id), eq(conversation.status, 'WAITING'), isNull(conversation.advisorId)))
          .returning({ id: conversation.id })
      : [];
    if (changed.length === 0) throw new AppError('CONFLICT', 'Cette demande est déjà prise ou clôturée.');

    return this.announceChange(id);
  }

  async closeConversation(user: CurrentUser, id: string): Promise<ConversationDto> {
    const current = await this.findState(id);
    if (!current || !canRead(user, current)) throw notFound();
    if (current.status !== 'CLOSED') {
      await this.db
        .update(conversation)
        .set({ status: 'CLOSED', closedAt: new Date() })
        .where(eq(conversation.id, id));
    }
    return this.announceChange(id);
  }

  async getConversation(user: CurrentUser, id: string): Promise<ConversationDto> {
    const current = await this.findState(id);
    if (!current || !canRead(user, current)) throw notFound();
    return this.getDto(id);
  }

  /** Messages dont le numéro dépasse afterSequence, dans l'ordre. Sert au chargement et à la reprise. */
  async readMessages(user: CurrentUser, id: string, afterSequence: number): Promise<MessageDto[]> {
    const current = await this.findState(id);
    if (!current || !canRead(user, current)) throw notFound();
    return this.findMessages(and(eq(message.conversationId, id), gt(message.sequence, afterSequence)));
  }

  async sendMessage(user: CurrentUser, input: SendMessageInput): Promise<MessageDto> {
    const { conversationId, clientMessageId, body } = input;

    const isNew = await this.db.transaction(async (tx) => {
      // Le verrou fait passer les envois d'une même conversation un par un, donc les numéros se suivent.
      const [current] = await tx.select().from(conversation).where(eq(conversation.id, conversationId)).for('update');
      if (!current || !canRead(user, current)) throw notFound();

      // Renvoi après une coupure : le message est déjà enregistré, il ne faut pas le doubler.
      const [existing] = await tx
        .select({ authorId: message.authorId })
        .from(message)
        .where(and(eq(message.conversationId, conversationId), eq(message.clientMessageId, clientMessageId)));
      if (existing && existing.authorId !== user.id) throw new AppError('INVALID', 'Identifiant de message déjà utilisé.');
      if (existing) return false;

      if (!canWrite(user, current)) throw new AppError('CLOSED', 'Cette conversation est clôturée.');

      const sequence = current.lastSequence + 1;
      await tx.insert(message).values({ conversationId, clientMessageId, sequence, authorId: user.id, body });
      await tx.update(conversation).set({ lastSequence: sequence }).where(eq(conversation.id, conversationId));
      return true;
    });

    const [saved] = await this.findMessages(
      and(eq(message.conversationId, conversationId), eq(message.clientMessageId, clientMessageId)),
    );
    // Le message est dans la base : on peut l'annoncer sans risque de le perdre.
    if (isNew) this.notifier.messageAdded(saved!);
    return saved!;
  }

  // --- Lectures internes ---

  private async findState(id: string) {
    const [found] = await this.db.select().from(conversation).where(eq(conversation.id, id));
    return found;
  }

  private async getDto(id: string): Promise<ConversationDto> {
    const [found] = await this.findConversations(eq(conversation.id, id), 'newest');
    if (!found) throw notFound();
    return found;
  }

  private async announceChange(id: string): Promise<ConversationDto> {
    const changed = await this.getDto(id);
    this.notifier.conversationChanged(changed);
    this.notifier.queueChanged();
    return changed;
  }

  private async findConversations(where: SQL, order: 'oldest' | 'newest'): Promise<ConversationDto[]> {
    const rows = await this.db
      .select({
        id: conversation.id,
        topic: conversation.topic,
        status: conversation.status,
        customerName: customer.name,
        customerLocale: conversation.locale,
        advisorName: advisor.name,
        createdAt: conversation.createdAt,
      })
      .from(conversation)
      .innerJoin(customer, eq(customer.id, conversation.customerId))
      .leftJoin(advisor, eq(advisor.id, conversation.advisorId))
      .where(where)
      .orderBy(order === 'oldest' ? asc(conversation.createdAt) : desc(conversation.createdAt));
    return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  }

  private async findMessages(where: SQL | undefined): Promise<MessageDto[]> {
    const rows = await this.db
      .select({
        id: message.id,
        conversationId: message.conversationId,
        clientMessageId: message.clientMessageId,
        sequence: message.sequence,
        author: { id: appUser.id, name: appUser.name, role: appUser.role },
        body: message.body,
        createdAt: message.createdAt,
      })
      .from(message)
      .innerJoin(appUser, eq(appUser.id, message.authorId))
      .where(where)
      .orderBy(asc(message.sequence));
    return rows.map((row) => ({ ...row, createdAt: row.createdAt.toISOString() }));
  }
}
