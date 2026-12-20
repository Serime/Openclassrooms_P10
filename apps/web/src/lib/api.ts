import type { ApiError, ConversationDto, ConversationListDto, Topic } from '@ycyw/contracts';

/** Appelle l'API depuis le navigateur. Le cookie de session est joint automatiquement. */
async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const response = await fetch(path, { headers: { 'Content-Type': 'application/json' }, ...options }).catch(() => null);
  if (!response) throw new Error('Le service ne répond pas. Vérifiez votre connexion.');
  if (!response.ok) {
    const error = (await response.json().catch(() => null)) as Partial<ApiError> | null;
    // Sans « code », la réponse ne vient pas de nos règles (panne par exemple) : son texte n'est pas montré.
    throw new Error(error?.code && error.message ? error.message : 'Une erreur est survenue. Réessayez dans un instant.');
  }
  return (await response.json()) as T;
}

const post = <T>(path: string, body: object = {}) => request<T>(path, { method: 'POST', body: JSON.stringify(body) });

export const api = {
  list: () => request<ConversationListDto>('/api/v1/conversations'),
  open: (topic: Topic) => post<ConversationDto>('/api/v1/conversations', { topic }),
  assign: (id: string) => post<ConversationDto>(`/api/v1/conversations/${id}/assign`),
  close: (id: string) => post<ConversationDto>(`/api/v1/conversations/${id}/close`),
  signOut: () => post('/api/auth/sign-out'),
};

/** Renvoie false si l'e-mail ou le mot de passe est faux, sans préciser lequel (US-02, CA2). */
export async function signIn(email: string, password: string): Promise<boolean> {
  const response = await fetch('/api/auth/sign-in/email', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  });
  if (response.ok) return true;
  if (response.status === 401) return false;
  throw new Error(response.status === 429 ? 'Trop d’essais. Patientez quelques secondes.' : 'Connexion impossible pour le moment.');
}
