'use client';

import { useEffect, useState } from 'react';
import type { DisplayedMessage } from '../lib/message-list';

/** Temps laissé au lecteur d'écran pour prendre le texte, avant de le retirer de la page. */
const CLEAR_AFTER_MS = 5000;

interface Props {
  messages: DisplayedMessage[];
  /** Numéro du dernier message présent à l'ouverture, ou null pendant le chargement. */
  openedAt: number | null;
  userId: string;
}

/**
 * Zone invisible lue par les lecteurs d'écran : auteur et texte de chaque nouveau message reçu (US-19, CA4).
 * Le focus ne bouge pas. Les messages déjà présents à l'ouverture et les siens ne sont pas lus.
 * Le texte est retiré ensuite : sinon, on le trouverait deux fois en parcourant la page.
 */
export function MessageAnnouncer({ messages, openedAt, userId }: Props) {
  const [clearedUpTo, setClearedUpTo] = useState(0);
  const incoming = messages.filter(
    ({ authorId, sequence }) =>
      authorId !== userId && openedAt !== null && sequence !== null && sequence > Math.max(openedAt, clearedUpTo),
  );
  const newest = incoming.at(-1)?.sequence;

  useEffect(() => {
    if (!newest) return;
    const timer = setTimeout(() => setClearedUpTo(newest), CLEAR_AFTER_MS);
    return () => clearTimeout(timer);
  }, [newest]);

  return (
    <div role="log" className="visually-hidden">
      {incoming.map((message) => (
        <p key={message.clientMessageId}>
          {message.authorName} : {message.body}
        </p>
      ))}
    </div>
  );
}
