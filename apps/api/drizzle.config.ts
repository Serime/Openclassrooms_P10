import { defineConfig } from 'drizzle-kit';

/** Utilisé par « npm run db:generate » pour écrire le SQL à partir de schema.ts. */
export default defineConfig({
  dialect: 'postgresql',
  schema: './src/database/schema.ts',
  out: './drizzle',
});
