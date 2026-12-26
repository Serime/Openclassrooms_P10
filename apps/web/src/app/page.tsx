import type { Metadata } from 'next';
import { redirect } from 'next/navigation';
import { LoginForm } from '../components/login-form';
import { getCurrentUser } from '../lib/server-api';

export const metadata: Metadata = { title: { absolute: 'Connexion — Your Car Your Way' } };

export default async function LoginPage() {
  if (await getCurrentUser()) redirect('/tchat');
  return (
    <main id="contenu" className="login">
      <p className="brand">Your Car Your Way</p>
      <h1 id="login-title">Connexion au tchat</h1>
      <LoginForm />
    </main>
  );
}
