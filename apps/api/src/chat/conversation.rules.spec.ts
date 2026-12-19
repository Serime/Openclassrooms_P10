import { describe, expect, it } from 'vitest';
import { canAssign, canRead, canWrite, type ConversationState, registerSending } from './conversation.rules.js';

const lea = { id: 'lea', role: 'CUSTOMER' } as const;
const tom = { id: 'tom', role: 'CUSTOMER' } as const;
const nora = { id: 'nora', role: 'ADVISOR' } as const;
const hugo = { id: 'hugo', role: 'ADVISOR' } as const;

const waiting: ConversationState = { customerId: 'lea', advisorId: null, status: 'WAITING' };
const open: ConversationState = { customerId: 'lea', advisorId: 'nora', status: 'OPEN' };
const closed: ConversationState = { ...open, status: 'CLOSED' };

describe('Lire une conversation', () => {
  it('est permis au client concerné et à son conseiller', () => {
    expect(canRead(lea, open)).toBe(true);
    expect(canRead(nora, open)).toBe(true);
  });

  it('est refusé à un autre client et à un autre conseiller', () => {
    expect(canRead(tom, open)).toBe(false);
    expect(canRead(hugo, open)).toBe(false);
  });

  it("est refusé à un conseiller tant qu'il n'a pas pris la demande", () => {
    expect(canRead(nora, waiting)).toBe(false);
  });
});

describe('Écrire dans une conversation', () => {
  it("est permis au client pendant l'attente", () => {
    expect(canWrite(lea, waiting)).toBe(true);
  });

  it('est refusé après la clôture, mais la lecture reste possible', () => {
    expect(canWrite(lea, closed)).toBe(false);
    expect(canRead(lea, closed)).toBe(true);
  });
});

describe('Prendre une demande', () => {
  it('est réservé aux conseillers', () => {
    expect(canAssign(nora, waiting)).toBe(true);
    expect(canAssign(lea, waiting)).toBe(false);
  });

  it('est refusé si elle est déjà attribuée', () => {
    expect(canAssign(hugo, open)).toBe(false);
  });
});

describe("Limiter la vitesse d'envoi", () => {
  it('accepte 10 messages, puis refuse le onzième', () => {
    let times: number[] | null = [];
    for (let i = 0; i < 10; i += 1) times = registerSending(times ?? [], 1_000 + i);
    expect(times).toHaveLength(10);
    expect(registerSending(times ?? [], 1_010)).toBeNull();
  });

  it('accepte de nouveau un message 10 secondes plus tard', () => {
    const times = Array.from({ length: 10 }, (_, i) => 1_000 + i);
    expect(registerSending(times, 11_000)).toHaveLength(10);
  });
});
