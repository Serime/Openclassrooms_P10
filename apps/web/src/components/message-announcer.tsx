import type { DisplayedMessage } from '../lib/message-list';

interface Props {
  messages: DisplayedMessage[];
  /** Numéro du dernier message présent à l'ouverture, ou null pendant le chargement. */
  openedAt: number | null;
  userId: string;
}

/**
 * Zone invisible lue par les lecteurs d'écran : auteur et texte de chaque nouveau message reçu (US-19, CA4).
 * Le focus ne bouge pas. Les messages déjà présents à l'ouverture et les siens ne sont pas lus.
 */
export function MessageAnnouncer({ messages, openedAt, userId }: Props) {
  const incoming = messages.filter(
    ({ authorId, sequence }) => authorId !== userId && openedAt !== null && sequence !== null && sequence > openedAt,
  );
  return (
    <div role="log" aria-label="Nouveaux messages" className="visually-hidden">
      {incoming.map((message) => (
        <p key={message.clientMessageId}>
          {message.authorName} : {message.body}
        </p>
      ))}
    </div>
  );
}
