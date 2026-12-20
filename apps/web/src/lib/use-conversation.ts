'use client';

import type { ConversationDto, MessageDto, UserDto } from '@ycyw/contracts';
import { useCallback, useEffect, useReducer, useRef, useState } from 'react';
import { type DisplayedMessage, lastSequenceWithoutGap, messageReducer, waitingMessages } from './message-list';
import type { ChatSocket } from './use-chat-socket';

const ACK_TIMEOUT_MS = 5000;

/**
 * Messages d'une conversation, tenus à jour en temps réel.
 * Après une coupure : redemande les messages manqués, puis renvoie ceux qui attendaient.
 */
export function useConversation(socket: ChatSocket, initial: ConversationDto, user: UserDto) {
  const [conversation, setConversation] = useState(initial);
  const [messages, dispatch] = useReducer(messageReducer, []);
  const [loadError, setLoadError] = useState<string | null>(null);
  /** Dernier message présent à l'ouverture. Seuls les suivants sont annoncés au lecteur d'écran. */
  const [openedAt, setOpenedAt] = useState<number | null>(null);
  const conversationId = initial.id;

  // Les fonctions ci-dessous ont besoin de la liste la plus récente, sans être recréées à chaque message.
  const latest = useRef<DisplayedMessage[]>(messages);
  useEffect(() => {
    latest.current = messages;
  }, [messages]);

  /** Envoie un message et attend la confirmation de l'API. */
  const deliver = useCallback(
    async ({ clientMessageId, body }: DisplayedMessage) => {
      if (!socket.connected) return; // Il partira à la reconnexion.
      try {
        const answer = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('message:send', { conversationId, clientMessageId, body });
        if (answer.ok) dispatch({ type: 'received', messages: [answer.data] });
        else dispatch({ type: 'failed', clientMessageId, error: answer.error.message });
      } catch {
        // Pas de réponse. Si la connexion est coupée, le message reste en attente et repartira seul.
        if (socket.connected) dispatch({ type: 'failed', clientMessageId, error: 'Aucune réponse du service.' });
      }
    },
    [socket, conversationId],
  );

  /** Premier chargement, et reprise après une coupure. */
  const synchronize = useCallback(async () => {
    try {
      const answer = await socket.timeout(ACK_TIMEOUT_MS).emitWithAck('conversation:join', {
        conversationId,
        afterSequence: lastSequenceWithoutGap(latest.current),
      });
      if (!answer.ok) return setLoadError(answer.error.message);
      setLoadError(null);
      setConversation(answer.data.conversation);
      dispatch({ type: 'received', messages: answer.data.messages });
      setOpenedAt((previous) => previous ?? answer.data.messages.at(-1)?.sequence ?? 0);
      // Même identifiant qu'au premier envoi : si l'API l'avait déjà reçu, elle ne le doublera pas.
      for (const message of waitingMessages(latest.current)) await deliver(message);
    } catch {
      if (socket.connected) setLoadError('La conversation ne se charge pas. Rechargez la page.');
    }
  }, [socket, conversationId, deliver]);

  useEffect(() => {
    const handleMessage = (message: MessageDto) => {
      if (message.conversationId !== conversationId) return;
      dispatch({ type: 'received', messages: [message] });
      // Un numéro a été sauté : on redemande ce qui manque.
      if (message.sequence > lastSequenceWithoutGap(latest.current) + 1) void synchronize();
    };
    const handleChange = (changed: ConversationDto) => {
      if (changed.id === conversationId) setConversation(changed);
    };

    socket.on('connect', synchronize);
    socket.on('message:new', handleMessage);
    socket.on('conversation:changed', handleChange);
    if (socket.connected) void synchronize();

    return () => {
      socket.off('connect', synchronize);
      socket.off('message:new', handleMessage);
      socket.off('conversation:changed', handleChange);
    };
  }, [socket, conversationId, synchronize]);

  const send = useCallback(
    (body: string) => {
      const message: DisplayedMessage = {
        clientMessageId: crypto.randomUUID(),
        body,
        authorId: user.id,
        authorName: user.name,
        createdAt: new Date().toISOString(),
        sequence: null,
        error: null,
      };
      dispatch({ type: 'drafted', message });
      void deliver(message);
    },
    [deliver, user],
  );

  const retry = useCallback(
    (message: DisplayedMessage) => {
      dispatch({ type: 'retried', clientMessageId: message.clientMessageId });
      void deliver(message);
    },
    [deliver],
  );

  return { conversation, messages, openedAt, loadError, send, retry };
}
