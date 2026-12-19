import { Injectable } from '@nestjs/common';
import type { ClientToServerEvents, ConversationDto, MessageDto, ServerToClientEvents } from '@ycyw/contracts';
import type { Server, Socket } from 'socket.io';
import type { CurrentUser } from '../identity/identity.service.js';

type NoServerEvents = Record<string, never>;

/** Données gardées par l'API pour chaque connexion. */
interface SocketData {
  user: CurrentUser;
  sentAt: number[];
}

export type ChatServer = Server<ClientToServerEvents, ServerToClientEvents, NoServerEvents, SocketData>;
export type ChatSocket = Socket<ClientToServerEvents, ServerToClientEvents, NoServerEvents, SocketData>;

export const ADVISORS_ROOM = 'advisors';
export const conversationRoom = (id: string) => `conversation:${id}`;

/**
 * Prévient les navigateurs concernés.
 * « to(salle) » atteint aussi ceux qui sont reliés à une autre copie de l'API : PostgreSQL relaie.
 */
@Injectable()
export class ChatNotifier {
  private server?: ChatServer;

  attach(server: ChatServer) {
    this.server = server;
  }

  messageAdded(message: MessageDto) {
    this.server?.to(conversationRoom(message.conversationId)).emit('message:new', message);
  }

  conversationChanged(conversation: ConversationDto) {
    this.server?.to(conversationRoom(conversation.id)).emit('conversation:changed', conversation);
  }

  queueChanged() {
    this.server?.to(ADVISORS_ROOM).emit('queue:changed');
  }
}
