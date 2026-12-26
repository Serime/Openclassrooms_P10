'use client';

import type { ConversationDto, ConversationListDto, UserDto } from '@ycyw/contracts';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';
import { Button } from 'react-aria-components';
import { api } from '../lib/api';
import { useChatSocket } from '../lib/use-chat-socket';
import { ConversationList } from './conversation-list';
import { ConversationView } from './conversation-view';
import { DemoPanel } from './demo-panel';
import { NewConversation } from './new-conversation';

const EMPTY: ConversationListDto = { waiting: [], mine: [] };

/** Écran du tchat, commun au client et au conseiller. */
export function ChatApp({ user }: { user: UserDto }) {
  const router = useRouter();
  const goToLogin = useCallback(() => router.replace('/'), [router]);
  const { socket, connected, instance } = useChatSocket(goToLogin);

  const [list, setList] = useState(EMPTY);
  const [selected, setSelected] = useState<ConversationDto | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      setList(await api.list());
    } catch (cause) {
      setError((cause as Error).message);
    }
  }, []);

  // La liste est relue au chargement, après une coupure et à chaque changement annoncé par l'API.
  useEffect(() => {
    socket.on('connect', refresh);
    socket.on('queue:changed', refresh);
    socket.on('conversation:changed', refresh);
    return () => {
      socket.off('connect', refresh);
      socket.off('queue:changed', refresh);
      socket.off('conversation:changed', refresh);
    };
  }, [socket, refresh]);

  /** Lance une action, ouvre la conversation obtenue et affiche l'erreur éventuelle. */
  async function run(action: () => Promise<ConversationDto>) {
    setError(null);
    try {
      setSelected(await action());
    } catch (cause) {
      setError((cause as Error).message);
    }
    await refresh();
  }

  async function signOut() {
    await api.signOut().catch(() => null);
    goToLogin();
    router.refresh();
  }

  return (
    <>
      {/* Visible au clavier seulement : saute l'en-tête. Inutile sur la page de connexion, qui n'en a pas. */}
      <a className="skip-link" href="#contenu">
        Aller au contenu
      </a>
      <header className="top-bar">
        <p className="brand">Your Car Your Way</p>
        <p>
          {user.name} ({user.role === 'ADVISOR' ? 'conseiller' : 'client'})
        </p>
        <Button className="secondary" onPress={signOut}>
          Se déconnecter
        </Button>
      </header>

      <main id="contenu" className="chat">
        <h1>{user.role === 'ADVISOR' ? 'Demandes des clients' : 'Discuter avec un conseiller'}</h1>
        {/* role="status" : lu sans interrompre, quand la connexion change. « instance » est vide avant la première. */}
        <p role="status" className={!connected && instance ? 'connection offline' : 'connection'}>
          {connected ? 'Connecté' : instance ? 'Connexion interrompue. Vos messages partiront à la reconnexion.' : 'Connexion en cours…'}
        </p>
        {/* Prévient le conseiller d'une nouvelle demande, même s'il est dans une conversation. */}
        {user.role === 'ADVISOR' && (
          <p role="status" className="visually-hidden">
            {list.waiting.length > 1 ? `${list.waiting.length} demandes en attente` : list.waiting.length === 1 ? '1 demande en attente' : ''}
          </p>
        )}
        <div role="alert">{error && <p className="error">{error}</p>}</div>

        <div className="columns">
          <div className="side">
            {user.role === 'CUSTOMER' && <NewConversation onOpen={(topic) => run(() => api.open(topic))} />}
            {user.role === 'ADVISOR' && (
              <ConversationList
                title="En attente"
                emptyText="Aucune demande en attente."
                conversations={list.waiting}
                actionLabel="Prendre en charge"
                onSelect={(item) => run(() => api.assign(item.id))}
              />
            )}
            <ConversationList
              title="Mes conversations"
              emptyText="Aucune conversation."
              conversations={list.mine}
              selectedId={selected?.id}
              onSelect={setSelected}
            />
          </div>

          {selected ? (
            // « key » recrée l'écran à chaque changement de conversation : aucun message ne se mélange.
            <ConversationView key={selected.id} socket={socket} initial={selected} user={user} onClose={() => run(() => api.close(selected.id))} />
          ) : (
            <p className="empty">Choisissez une conversation pour l’afficher ici.</p>
          )}
        </div>

        <DemoPanel socket={socket} connected={connected} instance={instance} />
      </main>
    </>
  );
}
