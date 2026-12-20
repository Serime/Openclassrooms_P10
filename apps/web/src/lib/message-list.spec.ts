import type { MessageDto } from '@ycyw/contracts';
import { describe, expect, it } from 'vitest';
import { type DisplayedMessage, lastSequenceWithoutGap, messageReducer, waitingMessages } from './message-list';

const received = (sequence: number, id = `m${sequence}`): MessageDto => ({
  id: `db-${id}`,
  conversationId: 'c1',
  clientMessageId: id,
  sequence,
  author: { id: 'nora', name: 'Nora Petit', role: 'ADVISOR' },
  body: `Message ${sequence}`,
  createdAt: '2026-12-15T10:00:00.000Z',
});

const draft = (id: string): DisplayedMessage => ({
  clientMessageId: id,
  body: 'Bonjour',
  authorId: 'lea',
  authorName: 'Léa Martin',
  createdAt: '2026-12-15T10:00:00.000Z',
  sequence: null,
  error: null,
});

const receive = (state: DisplayedMessage[], ...messages: MessageDto[]) =>
  messageReducer(state, { type: 'received', messages });

describe('Liste des messages', () => {
  it("remet dans l'ordre des messages arrivés en désordre", () => {
    const state = receive(receive([], received(3)), received(1), received(2));
    expect(state.map((message) => message.sequence)).toEqual([1, 2, 3]);
  });

  it("n'affiche qu'une fois un message reçu deux fois", () => {
    expect(receive(receive([], received(1)), received(1))).toHaveLength(1);
  });

  it('remplace le message en cours d’envoi par sa version confirmée', () => {
    const state = receive([draft('m1')], received(1));
    expect(state).toHaveLength(1);
    expect(state[0]?.sequence).toBe(1);
  });

  it("garde les messages en cours d'envoi à la fin", () => {
    const state = receive([draft('brouillon')], received(1), received(2));
    expect(state.map((message) => message.clientMessageId)).toEqual(['m1', 'm2', 'brouillon']);
  });

  it("ignore un échec annoncé après la confirmation de l'enregistrement", () => {
    const state = messageReducer(receive([], received(1)), { type: 'failed', clientMessageId: 'm1', error: 'Délai dépassé' });
    expect(state[0]?.error).toBeNull();
  });
});

describe('Reprise après une coupure', () => {
  it('repart du dernier message reçu sans trou', () => {
    expect(lastSequenceWithoutGap([])).toBe(0);
    expect(lastSequenceWithoutGap(receive([], received(1), received(2)))).toBe(2);
    expect(lastSequenceWithoutGap(receive([], received(1), received(2), received(4)))).toBe(2);
  });

  it('renvoie seulement les messages ni confirmés ni refusés', () => {
    const state = [...receive([], received(1)), draft('a-renvoyer'), { ...draft('refuse'), error: 'Conversation clôturée' }];
    expect(waitingMessages(state).map((message) => message.clientMessageId)).toEqual(['a-renvoyer']);
  });
});
