/**
 * Contrat entre le site et l'API : formats des données et noms des événements.
 * Les deux applications importent ce fichier, elles ne peuvent donc pas diverger.
 */
import { z } from 'zod';

/** Chemin de la connexion temps réel. Il est sous /api, comme le reste de l'API. */
export const SOCKET_PATH = '/api/socket.io';

export const MESSAGE_MAX_LENGTH = 2000;

export const ROLES = ['CUSTOMER', 'ADVISOR'] as const;
export type Role = (typeof ROLES)[number];

export const TOPICS = ['BOOKING', 'PAYMENT', 'VEHICLE', 'OTHER'] as const;
export type Topic = (typeof TOPICS)[number];

export const STATUSES = ['WAITING', 'OPEN', 'CLOSED'] as const;
export type Status = (typeof STATUSES)[number];

// --- Données reçues par l'API : toujours vérifiées par ces schémas ---

export const openConversationSchema = z.object({ topic: z.enum(TOPICS) });

export const joinSchema = z.object({
  conversationId: z.uuid(),
  /** Numéro du dernier message déjà affiché. 0 au premier chargement. */
  afterSequence: z.number().int().min(0),
});
export type JoinInput = z.infer<typeof joinSchema>;

export const sendMessageSchema = z.object({
  conversationId: z.uuid(),
  /** Choisi par le navigateur. S'il revient deux fois, c'est un renvoi, pas un nouveau message. */
  clientMessageId: z.uuid(),
  body: z.string().trim().min(1).max(MESSAGE_MAX_LENGTH),
});
export type SendMessageInput = z.infer<typeof sendMessageSchema>;

// --- Données envoyées par l'API ---

export interface UserDto {
  id: string;
  name: string;
  role: Role;
}

export interface ConversationDto {
  id: string;
  topic: Topic;
  status: Status;
  /** Seules informations du client montrées au conseiller (US-21, CA3). */
  customerName: string;
  customerLocale: string;
  advisorName: string | null;
  createdAt: string;
}

export interface ConversationListDto {
  /** Demandes sans conseiller, de la plus ancienne à la plus récente. Vide pour un client. */
  waiting: ConversationDto[];
  mine: ConversationDto[];
}

export interface MessageDto {
  id: string;
  conversationId: string;
  clientMessageId: string;
  /** Position dans la conversation : 1, 2, 3… sans trou. */
  sequence: number;
  author: UserDto;
  body: string;
  createdAt: string;
}

// --- Événements temps réel ---

export const ERROR_CODES = ['UNAUTHENTICATED', 'INVALID', 'NOT_FOUND', 'CONFLICT', 'CLOSED', 'TOO_FAST', 'INTERNAL'] as const;
export type ErrorCode = (typeof ERROR_CODES)[number];

export interface ApiError {
  code: ErrorCode;
  message: string;
}

/** Réponse à un événement : soit un résultat, soit une erreur expliquée. */
export type Ack<T> = { ok: true; data: T } | { ok: false; error: ApiError };

export interface JoinResult {
  conversation: ConversationDto;
  messages: MessageDto[];
}

export interface ClientToServerEvents {
  'conversation:join': (input: JoinInput, ack: (response: Ack<JoinResult>) => void) => void;
  'message:send': (input: SendMessageInput, ack: (response: Ack<MessageDto>) => void) => void;
}

export interface ServerToClientEvents {
  /** Copie de l'API à laquelle le navigateur est relié (utile pour la démonstration). */
  'server:hello': (info: { instance: string }) => void;
  'message:new': (message: MessageDto) => void;
  'conversation:changed': (conversation: ConversationDto) => void;
  /** La liste des demandes en attente a changé : le conseiller la relit. */
  'queue:changed': () => void;
}
