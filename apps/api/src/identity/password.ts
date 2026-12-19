import { hash, verify } from '@node-rs/argon2';

// Argon2id est la méthode par défaut de cette bibliothèque.
// Réglages conseillés par l'OWASP : 19 Mio de mémoire, 2 passages, 1 fil.
const options = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

export const hashPassword = (password: string) => hash(password, options);

export const verifyPassword = (input: { hash: string; password: string }) => verify(input.hash, input.password);
