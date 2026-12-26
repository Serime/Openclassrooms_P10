import type { ConversationDto } from '@ycyw/contracts';
import { useId, useRef } from 'react';
import { Button } from 'react-aria-components';
import { formatLanguage, formatTime, STATUS_LABELS, TOPIC_LABELS } from '../lib/labels';
import { useFocusRescue } from '../lib/use-focus-rescue';

interface Props {
  title: string;
  emptyText: string;
  conversations: ConversationDto[];
  selectedId?: string;
  /** Verbe ajouté au bouton, par exemple « Prendre en charge ». */
  actionLabel?: string;
  onSelect: (conversation: ConversationDto) => void;
}

export function ConversationList({ title, emptyText, conversations, selectedId, actionLabel, onSelect }: Props) {
  const titleId = useId();
  const box = useRef<HTMLElement>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  // Une demande prise par un autre conseiller sort de la liste, même si on était dessus.
  useFocusRescue(box, heading);
  return (
    <section ref={box} aria-labelledby={titleId}>
      <h2 id={titleId} ref={heading} tabIndex={-1}>
        {title} ({conversations.length})
      </h2>
      {conversations.length === 0 && <p>{emptyText}</p>}
      <ul className="conversations">
        {conversations.map((item) => (
          <li key={item.id}>
            <Button className="conversation" aria-current={item.id === selectedId || undefined} onPress={() => onSelect(item)}>
              {actionLabel && <span className="action">{actionLabel}</span>}
              <strong>{TOPIC_LABELS[item.topic]}</strong>
              <span>
                {item.customerName}, {formatLanguage(item.customerLocale)}
                {/* Sans ce point, le lecteur d'écran colle les deux lignes. */}
                <span className="visually-hidden">. </span>
              </span>
              <span>
                {STATUS_LABELS[item.status]}, {formatTime(item.createdAt)}
              </span>
            </Button>
          </li>
        ))}
      </ul>
    </section>
  );
}
