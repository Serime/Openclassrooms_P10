import 'server-only';
import type { UserDto } from '@ycyw/contracts';
import { cookies } from 'next/headers';

/** Demande à l'API, depuis le serveur du site, qui est connecté. Le cookie reçu est transmis tel quel. */
export async function getCurrentUser(): Promise<UserDto | null> {
  const response = await fetch(`${process.env.API_INTERNAL_URL}/api/v1/me`, {
    headers: { cookie: (await cookies()).toString() },
    cache: 'no-store',
  });
  if (response.status === 401) return null;
  if (!response.ok) throw new Error(`API indisponible (${response.status})`);
  return (await response.json()) as UserDto;
}
