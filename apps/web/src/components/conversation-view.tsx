'use client';

import type { ConversationDto, UserDto } from '@ycyw/contracts';
import { useEffect, useRef } from 'react';
import { Button } from 'react-aria-components';
import { STATUS_LABELS, TOPIC_LABELS } from '../lib/labels';
import type { ChatSocket } from '../lib/use-chat-socket';
import { useConversation } from '../lib/use-conversation';
import { useFocusRescue } from '../lib/use-focus-rescue';
import { MessageAnnouncer } from './message-announcer';
import { MessageComposer } from './message-composer';
import { MessageHistory } from './message-history';

interface Props {
  socket: ChatSocket;
  initial: ConversationDto;
  user: UserDto;
  onClose: () => void;
}

export function ConversationView({ socket, initial, user, onClose }: Props) {
  const { conversation, messages, openedAt, loadError, send, retry } = useConversation(socket, initial, user);
  const box = useRef<HTMLElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  // Le champ et « Clôturer » disparaissent à la clôture, « Renvoyer » quand on l'active : le focus va au titre.
  useFocusRescue(box, title);

  // À l'ouverture, le focus va au titre : au clavier, on arrive directement dans la conversation.
  // Le titre est décrit par l'état : une zone « status » qui apparaît déjà remplie n'est pas toujours lue.
  useEffect(() => title.current?.focus(), []);

  const otherName = user.role === 'ADVISOR' ? conversation.customerName : conversation.advisorName;
  const closed = conversation.status === 'CLOSED';

  return (
    <section ref={box} className="conversation-view" aria-label="Conversation">
      <div className="conversation-header">
        <div>
          <h2 id="conversation-title" ref={title} tabIndex={-1} aria-describedby="conversation-status">
            {TOPIC_LABELS[conversation.topic]}
          </h2>
          <p id="conversation-status" role="status">
            {STATUS_LABELS[conversation.status]}
            {otherName ? `, avec ${otherName}` : closed ? '' : ', un conseiller va vous répondre'}
          </p>
        </div>
        {!closed && (
          <Button className="secondary" onPress={onClose}>
            Clôturer
          </Button>
        )}
      </div>

      <div role="alert">{loadError && <p className="error">{loadError}</p>}</div>
      <MessageHistory messages={messages} userId={user.id} onRetry={retry} />
      <MessageAnnouncer messages={messages} openedAt={openedAt} userId={user.id} />
      {closed ? <p>Cette conversation est clôturée. Vous pouvez la relire.</p> : <MessageComposer onSend={send} />}
    </section>
  );
}
