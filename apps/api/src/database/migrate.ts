/** Crée ou met à jour les tables. Lancé une seule fois, avant les copies de l'API. */
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { db, pool } from './client.js';

await migrate(db, { migrationsFolder: 'drizzle' });
console.log('Tables à jour.');
await pool.end();
