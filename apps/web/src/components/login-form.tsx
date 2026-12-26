'use client';

import { useRouter } from 'next/navigation';
import { type FormEvent, useState } from 'react';
import { Button, FieldError, Form, Input, Label, TextField } from 'react-aria-components';
import { signIn } from '../lib/api';

export function LoginForm() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const data = new FormData(event.currentTarget);
    setPending(true);
    setError(null);
    try {
      if (await signIn(String(data.get('email')), String(data.get('password')))) {
        router.push('/tchat');
        return;
      }
      setError('E-mail ou mot de passe incorrect.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Connexion impossible.');
    }
    setPending(false);
  }

  return (
    // Nommé par le titre de la page : le lecteur d'écran l'annonce en entrant dans le premier champ.
    <Form onSubmit={handleSubmit} aria-labelledby="login-title">
      {/* role="alert" : le lecteur d'écran lit l'erreur dès qu'elle apparaît. */}
      <div role="alert">{error && <p className="error">{error}</p>}</div>
      <TextField name="email" type="email" autoComplete="username" isRequired>
        <Label>E-mail</Label>
        <Input />
        <FieldError className="error" />
      </TextField>
      <TextField name="password" type="password" autoComplete="current-password" isRequired>
        <Label>Mot de passe</Label>
        <Input />
        <FieldError className="error" />
      </TextField>
      <Button type="submit" isPending={pending}>
        {pending ? 'Connexion en cours…' : 'Se connecter'}
      </Button>
    </Form>
  );
}
