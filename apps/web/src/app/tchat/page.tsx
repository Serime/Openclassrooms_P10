import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { ChatApp } from '../../components/chat-app';
import { getCurrentUser } from '../../lib/server-api';

export const metadata: Metadata = { title: 'Tchat' };

/** Le serveur vérifie la session avant d'envoyer la page : un visiteur est renvoyé vers la connexion. */
export default async function ChatPage() {
  const user = await getCurrentUser();
  if (!user) redirect('/');
  return <ChatApp user={user} />;
}
