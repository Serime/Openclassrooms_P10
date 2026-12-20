'use client';

import { type ClientToServerEvents, type ServerToClientEvents, SOCKET_PATH } from '@ycyw/contracts';
import { useEffect, useState } from 'react';
import { io, type Socket } from 'socket.io-client';

export type ChatSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

export interface ChatConnection {
  socket: ChatSocket;
  connected: boolean;
  /** Copie de l'API à laquelle le navigateur est relié. */
  instance: string | null;
}

/** Ouvre la connexion temps réel quand la page du tchat s'affiche, et la ferme quand on la quitte (ECO-2). */
export function useChatSocket(onSessionEnded: () => void): ChatConnection {
  const [socket] = useState<ChatSocket>(() =>
    io({ path: SOCKET_PATH, transports: ['websocket'], autoConnect: false, reconnectionDelayMax: 3000 }),
  );
  const [connected, setConnected] = useState(false);
  const [instance, setInstance] = useState<string | null>(null);

  useEffect(() => {
    const handleConnect = () => setConnected(true);
    const handleDisconnect = (reason: string) => {
      setConnected(false);
      // L'API a fermé la connexion elle-même : une nouvelle tentative dira si la session est terminée.
      if (reason === 'io server disconnect') socket.connect();
    };
    let retryTimer: ReturnType<typeof setTimeout>;
    const handleError = (error: Error) => {
      if (error.message === 'UNAUTHENTICATED') return onSessionEnded();
      // Socket.IO réessaie seul si le réseau est coupé (active), mais pas si l'API a refusé la connexion.
      if (!socket.active) retryTimer = setTimeout(() => socket.connect(), 3000);
    };
    const handleHello = (info: { instance: string }) => setInstance(info.instance);

    socket.on('connect', handleConnect);
    socket.on('disconnect', handleDisconnect);
    socket.on('connect_error', handleError);
    socket.on('server:hello', handleHello);
    socket.connect();

    return () => {
      clearTimeout(retryTimer);
      socket.off('connect', handleConnect);
      socket.off('disconnect', handleDisconnect);
      socket.off('connect_error', handleError);
      socket.off('server:hello', handleHello);
      socket.disconnect();
    };
  }, [socket, onSessionEnded]);

  return { socket, connected, instance };
}
