import type { ConversationDto } from '@ycyw/contracts';
import { useId } from 'react';
import { Button } from 'react-aria-components';
import { formatTime, STATUS_LABELS, TOPIC_LABELS } from '../lib/labels';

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
  return (
    <section aria-labelledby={titleId}>
      <h2 id={titleId}>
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
                {item.customerName}, {item.customerLocale}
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
