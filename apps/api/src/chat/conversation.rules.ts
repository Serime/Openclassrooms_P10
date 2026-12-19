/**
 * Règles du tchat. Elles ne connaissent ni la base, ni le web : on peut donc les tester seules.
 */
import type { Role, Status } from '@ycyw/contracts';

interface Person {
  id: string;
  role: Role;
}

export interface ConversationState {
  customerId: string;
  advisorId: string | null;
  status: Status;
}

/** Le client lit sa conversation, le conseiller celles qui lui sont attribuées (US-19, CA6). */
export function canRead(person: Person, conversation: ConversationState): boolean {
  return person.role === 'CUSTOMER' ? conversation.customerId === person.id : conversation.advisorId === person.id;
}

/** On écrit dans une conversation que l'on peut lire, tant qu'elle n'est pas clôturée. */
export function canWrite(person: Person, conversation: ConversationState): boolean {
  return canRead(person, conversation) && conversation.status !== 'CLOSED';
}

/** Un conseiller ne prend qu'une demande encore en attente (US-21, CA2). */
export function canAssign(person: Person, conversation: ConversationState): boolean {
  return person.role === 'ADVISOR' && conversation.status === 'WAITING' && conversation.advisorId === null;
}

const LIMIT = 10;
const PERIOD_MS = 10_000;

/**
 * Limite l'envoi à 10 messages par période de 10 secondes.
 * Renvoie les heures d'envoi à retenir, ou null si l'envoi est trop rapide.
 */
export function registerSending(previous: number[], now: number): number[] | null {
  const recent = previous.filter((time) => now - time < PERIOD_MS);
  return recent.length >= LIMIT ? null : [...recent, now];
}
