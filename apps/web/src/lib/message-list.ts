/**
 * Liste des messages affichés. Ces fonctions ne dépendent ni de React ni du réseau : elles se testent seules.
 */
import type { MessageDto } from '@ycyw/contracts';

export interface DisplayedMessage {
  clientMessageId: string;
  body: string;
  authorId: string;
  authorName: string;
  createdAt: string;
  /** Numéro donné par la base. Absent tant que l'API n'a pas confirmé l'enregistrement. */
  sequence: number | null;
  /** Raison de l'échec, si l'envoi a été refusé. */
  error: string | null;
}

export type MessageAction =
  | { type: 'received'; messages: MessageDto[] }
  | { type: 'drafted'; message: DisplayedMessage }
  | { type: 'failed'; clientMessageId: string; error: string }
  | { type: 'retried'; clientMessageId: string };

/** Messages confirmés dans l'ordre de la base, puis messages en cours d'envoi. */
function sort(messages: DisplayedMessage[]): DisplayedMessage[] {
  const position = (message: DisplayedMessage) => message.sequence ?? Number.MAX_SAFE_INTEGER;
  return messages.toSorted((a, b) => position(a) - position(b));
}

export function messageReducer(state: DisplayedMessage[], action: MessageAction): DisplayedMessage[] {
  switch (action.type) {
    case 'received': {
      // L'identifiant sert de clé : un message reçu deux fois remplace le premier au lieu de s'ajouter.
      const byId = new Map(state.map((message) => [message.clientMessageId, message]));
      for (const { clientMessageId, body, author, createdAt, sequence } of action.messages) {
        byId.set(clientMessageId, {
          clientMessageId,
          body,
          authorId: author.id,
          authorName: author.name,
          createdAt,
          sequence,
          error: null,
        });
      }
      return sort([...byId.values()]);
    }
    case 'drafted':
      return [...state, action.message];
    case 'failed':
      return state.map((message) =>
        // Un message déjà confirmé par un autre chemin ne peut plus échouer.
        message.clientMessageId === action.clientMessageId && message.sequence === null
          ? { ...message, error: action.error }
          : message,
      );
    case 'retried':
      return state.map((message) =>
        message.clientMessageId === action.clientMessageId ? { ...message, error: null } : message,
      );
  }
}

/**
 * Dernier numéro reçu sans trou avant lui. Avec 1, 2, 4, la réponse est 2 :
 * la reprise redemandera le message 3.
 */
export function lastSequenceWithoutGap(messages: DisplayedMessage[]): number {
  let last = 0;
  for (const { sequence } of messages) {
    if (sequence !== last + 1) break;
    last = sequence;
  }
  return last;
}

/** Messages à renvoyer après une coupure : ni confirmés, ni refusés. */
export function waitingMessages(messages: DisplayedMessage[]): DisplayedMessage[] {
  return messages.filter((message) => message.sequence === null && message.error === null);
}
