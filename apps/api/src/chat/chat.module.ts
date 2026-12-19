import { Module } from '@nestjs/common';
import { IdentityModule } from '../identity/identity.module.js';
import { ChatController } from './chat.controller.js';
import { ChatGateway } from './chat.gateway.js';
import { ChatNotifier } from './chat.notifier.js';
import { ChatService } from './chat.service.js';

@Module({
  imports: [IdentityModule],
  controllers: [ChatController],
  providers: [ChatService, ChatNotifier, ChatGateway],
})
export class ChatModule {}
