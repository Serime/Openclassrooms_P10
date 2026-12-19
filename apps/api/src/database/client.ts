import { drizzle } from 'drizzle-orm/node-postgres';
import pg from 'pg';
import { config } from '../config.js';
import * as schema from './schema.js';

/** Connexions partagées par les requêtes, les sessions et le relais temps réel. */
export const pool = new pg.Pool({ connectionString: config.DATABASE_URL, max: 10 });

// Sans ces écoutes, une coupure de la base arrêterait l'API. Une nouvelle connexion est créée ensuite.
const logLoss = (error: Error) => console.error('Connexion PostgreSQL perdue :', error.message);
pool.on('error', logLoss); // connexion au repos
pool.on('connect', (client) => client.on('error', logLoss)); // connexion utilisée, dont celle du relais temps réel

export const db = drizzle(pool, { schema });
export type Database = typeof db;
