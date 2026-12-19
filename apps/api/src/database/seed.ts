/** Crée les comptes de démonstration. Peut être relancé sans créer de doublon. */
import { z } from 'zod';
import { hashPassword } from '../identity/password.js';
import { db, pool } from './client.js';
import { account, appUser } from './schema.js';

const demoPassword = z.string().min(12).parse(process.env.DEMO_PASSWORD);

const people = [
  { email: 'lea@example.test', name: 'Léa Martin', role: 'CUSTOMER', locale: 'fr-FR' },
  { email: 'tom@example.test', name: 'Tom Baker', role: 'CUSTOMER', locale: 'en-GB' },
  { email: 'nora@example.test', name: 'Nora Petit', role: 'ADVISOR', locale: 'fr-FR' },
  { email: 'hugo@example.test', name: 'Hugo Blanc', role: 'ADVISOR', locale: 'fr-FR' },
] as const;

for (const person of people) {
  const [user] = await db
    .insert(appUser)
    .values({ ...person, emailVerified: true })
    .onConflictDoUpdate({ target: appUser.email, set: person })
    .returning();
  if (!user) throw new Error(`Compte non créé : ${person.email}`);

  const password = await hashPassword(demoPassword);
  await db
    .insert(account)
    .values({ userId: user.id, accountId: user.id, providerId: 'credential', password })
    .onConflictDoUpdate({ target: [account.providerId, account.accountId], set: { password } });
}

console.log(`${people.length} comptes de démonstration prêts.`);
await pool.end();
