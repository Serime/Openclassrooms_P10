import { z } from 'zod';

const environment = z.object({
  /** Adresse de PostgreSQL, mot de passe compris. */
  DATABASE_URL: z.url(),
  /** Clé qui signe les cookies de session. */
  BETTER_AUTH_SECRET: z.string().min(32),
  /** Adresse vue par le navigateur. Toute autre origine est refusée. */
  PUBLIC_URL: z.url(),
  /** Nom de cette copie de l'API, affiché pendant la démonstration. */
  INSTANCE_NAME: z.string().default('API'),
  PORT: z.coerce.number().int().default(3001),
});

/** Une variable absente ou invalide arrête l'API dès le démarrage, avec son nom. */
export const config = environment.parse(process.env);
