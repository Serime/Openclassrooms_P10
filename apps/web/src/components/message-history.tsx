'use client';

import { useLayoutEffect, useRef } from 'react';
import { Button } from 'react-aria-components';
import { formatTime } from '../lib/labels';
import type { DisplayedMessage } from '../lib/message-list';

interface Props {
  messages: DisplayedMessage[];
  userId: string;
  onRetry: (message: DisplayedMessage) => void;
}

export function MessageHistory({ messages, userId, onRetry }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const atBottom = useRef(true);

  // On ne descend que si le lecteur était déjà en bas : relire un ancien message n'est jamais interrompu.
  useLayoutEffect(() => {
    if (atBottom.current && box.current) box.current.scrollTop = box.current.scrollHeight;
  }, [messages]);

  return (
    <div
      ref={box}
      className="history"
      role="region"
      aria-label="Messages"
      tabIndex={0} // Permet de faire défiler au clavier.
      onScroll={({ currentTarget: { scrollHeight, scrollTop, clientHeight } }) => {
        atBottom.current = scrollHeight - scrollTop - clientHeight < 40;
      }}
    >
      {messages.length === 0 && <p>Aucun message pour le moment.</p>}
      <ol>
        {messages.map((message) => (
          <li key={message.clientMessageId} className={message.authorId === userId ? 'message own' : 'message'}>
            <p className="meta">
              <strong>{message.authorId === userId ? 'Vous' : message.authorName}</strong>
              <time dateTime={message.createdAt}>{formatTime(message.createdAt)}</time>
            </p>
            <p className="body">{message.body}</p>
            {message.sequence === null && !message.error && <p className="meta">Envoi en attente…</p>}
            {message.error && (
              <div className="failure">
                <p className="error">Non envoyé. {message.error}</p>
                <Button className="secondary" onPress={() => onRetry(message)}>
                  Renvoyer
                </Button>
              </div>
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}
