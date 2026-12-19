import { Module } from '@nestjs/common';
import { ChatModule } from './chat/chat.module.js';
import { DatabaseModule } from './database/database.module.js';
import { HealthController } from './health.controller.js';

@Module({ imports: [DatabaseModule, ChatModule], controllers: [HealthController] })
export class AppModule {}
