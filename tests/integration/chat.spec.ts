/**
 * Preuves apportées par la preuve de concept (proposition d'architecture, partie 17.3).
 * Léa et Tom sont clients, Nora et Hugo sont conseillers.
 * Le client est relié à la copie 1 de l'API, le conseiller à la copie 2.
 */
import { randomUUID } from 'node:crypto';
import type { ConversationDto, MessageDto } from '@ycyw/contracts';
import { afterEach, beforeAll, describe, expect, it } from 'vitest';
import { API_1, API_2, closeSockets, connect, rest, signIn, signOut, type TestSocket } from './helpers.js';

let lea: string;
let tom: string;
let nora: string;
let hugo: string;

beforeAll(async () => {
  lea = await signIn('lea');
  tom = await signIn('tom');
  nora = await signIn('nora');
  hugo = await signIn('hugo');
});

afterEach(closeSockets);

async function openConversation(): Promise<string> {
  const response = await rest(lea, '/conversations', { topic: 'BOOKING' });
  expect(response.status).toBe(201);
  return ((await response.json()) as ConversationDto).id;
}

/** Léa ouvre une conversation et Nora la prend en charge. */
async function openWithNora(): Promise<string> {
  const id = await openConversation();
  expect((await rest(nora, `/conversations/${id}/assign`, {})).status).toBe(200);
  return id;
}

const join = (socket: TestSocket, conversationId: string, afterSequence = 0) =>
  socket.timeout(3000).emitWithAck('conversation:join', { conversationId, afterSequence });

const send = (socket: TestSocket, conversationId: string, body: string, clientMessageId: string = randomUUID()) =>
  socket.timeout(3000).emitWithAck('message:send', { conversationId, clientMessageId, body });

const nextMessage = (socket: TestSocket) => new Promise<MessageDto>((resolve) => socket.once('message:new', resolve));

async function readAll(socket: TestSocket, conversationId: string, afterSequence = 0): Promise<MessageDto[]> {
  const answer = await join(socket, conversationId, afterSequence);
  if (!answer.ok) throw new Error(answer.error.message);
  return answer.data.messages;
}

describe('Échange en direct entre deux copies de l’API', () => {
  it('transmet un message du client (copie 1) au conseiller (copie 2) en moins d’une seconde', async () => {
    const id = await openWithNora();
    const customer = await connect(API_1, lea);
    const advisor = await connect(API_2, nora);
    await join(customer, id);
    await join(advisor, id);

    const start = performance.now();
    const received = nextMessage(advisor);
    await send(customer, id, 'Bonjour, puis-je rendre la voiture à Lyon ?');
    expect(await received).toMatchObject({ body: 'Bonjour, puis-je rendre la voiture à Lyon ?', sequence: 1, author: { name: 'Léa Martin' } });
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it('transmet aussi un message de 2 000 caractères, la taille maximale', async () => {
    const id = await openWithNora();
    const customer = await connect(API_1, lea);
    const advisor = await connect(API_2, nora);
    await join(customer, id);
    await join(advisor, id);

    // Caractères chinois : trois octets chacun, pour approcher la limite du relais PostgreSQL.
    const body = '漢'.repeat(2000);
    const received = nextMessage(advisor);
    await send(customer, id, body);
    expect((await received).body).toBe(body);
  });
});

describe('Aucun message perdu, doublé ou désordonné', () => {
  it('rend après une coupure les messages manqués, dans l’ordre', async () => {
    const id = await openWithNora();
    const customer = await connect(API_1, lea);
    const advisor = await connect(API_2, nora);
    await send(customer, id, 'un');
    expect(await readAll(advisor, id)).toHaveLength(1);

    advisor.disconnect();
    await send(customer, id, 'deux');
    await send(customer, id, 'trois');

    const back = await connect(API_1, nora);
    const missed = await readAll(back, id, 1);
    expect(missed.map((message) => [message.sequence, message.body])).toEqual([[2, 'deux'], [3, 'trois']]);
  });

  it('n’enregistre qu’une fois un message renvoyé, même en parallèle sur les deux copies', async () => {
    const id = await openWithNora();
    const first = await connect(API_1, lea);
    const second = await connect(API_2, lea);
    const sameId = randomUUID();

    const answers = await Promise.all([send(first, id, 'Bonjour', sameId), send(second, id, 'Bonjour', sameId), send(first, id, 'Bonjour', sameId)]);
    expect(answers.map((answer) => answer.ok && answer.data.sequence)).toEqual([1, 1, 1]);
    expect(await readAll(first, id)).toHaveLength(1);
  });

  it('numérote sans trou des messages envoyés au même instant par deux personnes', async () => {
    const id = await openWithNora();
    const customer = await connect(API_1, lea);
    const advisor = await connect(API_2, nora);

    await Promise.all(
      Array.from({ length: 10 }, (_, i) => [send(customer, id, `client ${i}`), send(advisor, id, `conseiller ${i}`)]).flat(),
    );
    const sequences = (await readAll(customer, id)).map((message) => message.sequence);
    expect(sequences).toEqual(Array.from({ length: 20 }, (_, i) => i + 1));
  });
});

describe('Accès refusés', () => {
  it('empêche un autre client et un autre conseiller de lire, d’écrire ou de clôturer', async () => {
    const id = await openWithNora();
    for (const intruder of [tom, hugo]) {
      const socket = await connect(API_1, intruder);
      expect(await join(socket, id)).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
      expect(await send(socket, id, 'intrusion')).toMatchObject({ ok: false, error: { code: 'NOT_FOUND' } });
      expect((await rest(intruder, `/conversations/${id}/close`, {})).status).toBe(404);
    }
  });

  it('n’envoie pas les messages à un intrus relié au même moment', async () => {
    const id = await openWithNora();
    const customer = await connect(API_1, lea);
    const intruder = await connect(API_1, tom);
    await join(intruder, id);
    let leaked = false;
    intruder.on('message:new', () => (leaked = true));
    await send(customer, id, 'confidentiel');
    await new Promise((resolve) => setTimeout(resolve, 300));
    expect(leaked).toBe(false);
  });

  it('refuse une connexion sans session, ou lancée depuis un autre site', async () => {
    await expect(connect(API_1, '')).rejects.toThrow('UNAUTHENTICATED');
    await expect(connect(API_1, lea, 'https://site-malveillant.test')).rejects.toThrow();
    expect((await rest('', '/conversations')).status).toBe(401);
  });

  it('refuse l’action suivante dès que la session est fermée', async () => {
    const id = await openConversation();
    const cookie = await signIn('lea');
    const socket = await connect(API_2, cookie);
    expect(await send(socket, id, 'avant')).toMatchObject({ ok: true });
    await signOut(cookie);
    expect(await send(socket, id, 'après')).toMatchObject({ ok: false, error: { code: 'UNAUTHENTICATED' } });
  });

  it('refuse un message vide, trop long ou mal formé', async () => {
    const id = await openConversation();
    const socket = await connect(API_1, lea);
    for (const answer of [await send(socket, id, '   '), await send(socket, id, 'a'.repeat(2001)), await send(socket, 'pas-un-identifiant', 'Bonjour')]) {
      expect(answer).toMatchObject({ ok: false, error: { code: 'INVALID' } });
    }
  });

  it('ralentit un envoi trop rapide', async () => {
    const id = await openConversation();
    const socket = await connect(API_1, lea);
    const answers = await Promise.all(Array.from({ length: 11 }, (_, i) => send(socket, id, `message ${i}`)));
    expect(answers.filter((answer) => !answer.ok && answer.error.code === 'TOO_FAST')).toHaveLength(1);
  });
});

describe('Prise en charge par un seul conseiller', () => {
  it('n’attribue chaque demande qu’à un conseiller quand deux cliquent en même temps', async () => {
    // Dix demandes d'un coup : la situation « au même instant » se produit à coup presque sûr.
    const ids = await Promise.all(Array.from({ length: 10 }, openConversation));
    const results = await Promise.all(
      ids.map(async (id) => {
        const responses = await Promise.all([
          rest(nora, `/conversations/${id}/assign`, {}, API_1),
          rest(hugo, `/conversations/${id}/assign`, {}, API_2),
        ]);
        return responses.map((response) => response.status).sort();
      }),
    );
    expect(results).toEqual(ids.map(() => [200, 409]));
  });

  it('prévient les conseillers des deux copies quand une demande arrive', async () => {
    const sockets = [await connect(API_1, nora), await connect(API_2, hugo)];
    const signals = sockets.map((socket) => new Promise<void>((resolve) => socket.once('queue:changed', resolve)));
    await openConversation();
    await Promise.all(signals);
  });

  it('refuse tout nouveau message après la clôture, mais garde la lecture', async () => {
    const id = await openWithNora();
    const customer = await connect(API_1, lea);
    await send(customer, id, 'Merci');
    expect((await rest(nora, `/conversations/${id}/close`, {})).status).toBe(200);
    expect(await send(customer, id, 'Une dernière chose')).toMatchObject({ ok: false, error: { code: 'CLOSED' } });
    expect(await readAll(customer, id)).toHaveLength(1);
  });
});
