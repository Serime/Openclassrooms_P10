import type { INestApplicationContext } from '@nestjs/common';
import { IoAdapter } from '@nestjs/platform-socket.io';
import { createAdapter } from '@socket.io/postgres-adapter';
import type { ServerOptions } from 'socket.io';
import { config } from '../config.js';
import { pool } from '../database/client.js';

/** Règle Socket.IO : origine contrôlée et relais entre les copies de l'API par PostgreSQL. */
export class PostgresIoAdapter extends IoAdapter {
  constructor(app: INestApplicationContext) {
    super(app);
  }

  override createIOServer(port: number, options?: ServerOptions) {
    const server = super.createIOServer(port, {
      ...options,
      // Un autre site ne peut pas ouvrir de connexion avec le cookie du client.
      allowRequest: (request, callback) => callback(null, request.headers.origin === config.PUBLIC_URL),
    } as ServerOptions);
    server.adapter(createAdapter(pool, { errorHandler: (error) => console.error('Relais PostgreSQL :', error.message) }));
    return server;
  }
}
