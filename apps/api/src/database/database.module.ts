import { Global, Module, type OnApplicationShutdown } from '@nestjs/common';
import { db, pool } from './client.js';

/** Jeton d'injection : @Inject(DATABASE) donne accès à la base. */
export const DATABASE = Symbol('DATABASE');

@Global()
@Module({ providers: [{ provide: DATABASE, useValue: db }], exports: [DATABASE] })
export class DatabaseModule implements OnApplicationShutdown {
  /** Ferme proprement les connexions à l'arrêt de l'API. */
  async onApplicationShutdown() {
    await pool.end();
  }
}
