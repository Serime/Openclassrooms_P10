/** Outils des tests d'intégration : se connecter, appeler l'API et ouvrir des connexions temps réel. */
import { type ClientToServerEvents, type ServerToClientEvents, SOCKET_PATH } from '@ycyw/contracts';
import { io, type Socket } from 'socket.io-client';

function required(name: string): string {
  const value = process.env[name];
  if (!value) throw new Error(`Variable ${name} absente : lancez « docker compose run --rm --build tests ».`);
  return value;
}

export const API_1 = required('API_1_URL');
export const API_2 = required('API_2_URL');
const ORIGIN = required('PUBLIC_URL');
const PASSWORD = required('DEMO_PASSWORD');

export type TestSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Se connecte et renvoie le cookie de session. */
export async function signIn(firstName: 'lea' | 'tom' | 'nora' | 'hugo'): Promise<string> {
  const response = await fetch(`${API_1}/api/auth/sign-in/email`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN },
    body: JSON.stringify({ email: `${firstName}@example.test`, password: PASSWORD }),
  });
  if (!response.ok) throw new Error(`Connexion de ${firstName} refusée (${response.status})`);
  return response.headers.getSetCookie().map((cookie) => cookie.split(';')[0]).join('; ');
}

export async function signOut(cookie: string): Promise<void> {
  await fetch(`${API_1}/api/auth/sign-out`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Origin: ORIGIN, Cookie: cookie },
    body: '{}',
  });
}

export function rest(cookie: string, path: string, body?: object, api = API_1): Promise<Response> {
  return fetch(`${api}/api/v1${path}`, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json', Cookie: cookie },
    body: body && JSON.stringify(body),
  });
}

const opened: TestSocket[] = [];

/** Ouvre une connexion temps réel vers la copie demandée de l'API. */
export async function connect(api: string, cookie: string, origin = ORIGIN): Promise<TestSocket> {
  const socket: TestSocket = io(api, {
    path: SOCKET_PATH,
    transports: ['websocket'],
    forceNew: true,
    reconnection: false,
    extraHeaders: { Cookie: cookie, Origin: origin },
  });
  opened.push(socket);
  await new Promise<void>((resolve, reject) => {
    socket.once('connect', resolve);
    socket.once('connect_error', reject);
  });
  return socket;
}

export function closeSockets() {
  for (const socket of opened.splice(0)) socket.disconnect();
}
