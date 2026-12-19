import { betterAuth } from 'better-auth';
import { drizzleAdapter } from 'better-auth/adapters/drizzle';
import { config } from '../config.js';
import { db } from '../database/client.js';
import { account, appUser, session, verification } from '../database/schema.js';
import { hashPassword, verifyPassword } from './password.js';

/** Connexion par e-mail et mot de passe, avec des sessions enregistrées dans la base. */
export const auth = betterAuth({
  baseURL: config.PUBLIC_URL,
  basePath: '/api/auth',
  secret: config.BETTER_AUTH_SECRET,
  trustedOrigins: [config.PUBLIC_URL],
  database: drizzleAdapter(db, { provider: 'pg', schema: { user: appUser, account, session, verification } }),
  emailAndPassword: {
    enabled: true,
    // Hors périmètre de la preuve de concept : les comptes viennent de seed.ts.
    disableSignUp: true,
    password: { hash: hashPassword, verify: verifyPassword },
  },
  user: {
    additionalFields: {
      // input: false interdit de choisir son propre rôle.
      role: { type: 'string', required: true, input: false },
      locale: { type: 'string', required: true, input: false },
    },
  },
  advanced: { database: { generateId: 'uuid' } },
  // Limite les essais de mot de passe. Volontairement large : les tests se connectent souvent.
  rateLimit: { enabled: true, customRules: { '/sign-in/email': { window: 10, max: 30 } } },
});
