import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import { toNodeHandler } from 'better-auth/node';
import { AppErrorFilter } from './app-error.js';
import { AppModule } from './app.module.js';
import { PostgresIoAdapter } from './chat/postgres-io.adapter.js';
import { config } from './config.js';
import { auth } from './identity/auth.js';

const app = await NestFactory.create<NestExpressApplication>(AppModule, { bodyParser: false });

// Better Auth lit lui-même ses requêtes : il doit être branché avant la lecture du JSON.
app.use('/api/auth', toNodeHandler(auth));
app.useBodyParser('json', { limit: '16kb' });

app.setGlobalPrefix('api/v1', { exclude: ['health'] });
app.disable('x-powered-by');
app.useGlobalFilters(new AppErrorFilter());
app.useWebSocketAdapter(new PostgresIoAdapter(app));
app.enableShutdownHooks();

await app.listen(config.PORT);
console.log(`${config.INSTANCE_NAME} écoute sur le port ${config.PORT}.`);
