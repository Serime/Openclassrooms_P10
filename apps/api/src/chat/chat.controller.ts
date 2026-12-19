import { Body, Controller, Get, HttpCode, Param, ParseUUIDPipe, Post, UseGuards } from '@nestjs/common';
import { type ConversationDto, type ConversationListDto, openConversationSchema, type UserDto } from '@ycyw/contracts';
import { parseInput } from '../app-error.js';
import type { CurrentUser } from '../identity/identity.service.js';
import { SessionGuard, User } from '../identity/session.guard.js';
import { ChatService } from './chat.service.js';

/** Actions REST du tchat. Les messages passent par ChatGateway, en temps réel. */
@Controller()
@UseGuards(SessionGuard)
export class ChatController {
  constructor(private readonly chat: ChatService) {}

  @Get('me')
  me(@User() user: CurrentUser): UserDto {
    return { id: user.id, name: user.name, role: user.role };
  }

  @Get('conversations')
  list(@User() user: CurrentUser): Promise<ConversationListDto> {
    return this.chat.listConversations(user);
  }

  @Post('conversations')
  open(@User() user: CurrentUser, @Body() body: unknown): Promise<ConversationDto> {
    return this.chat.openConversation(user, parseInput(openConversationSchema, body).topic);
  }

  @Post('conversations/:id/assign')
  @HttpCode(200)
  assign(@User() user: CurrentUser, @Param('id', ParseUUIDPipe) id: string): Promise<ConversationDto> {
    return this.chat.assignConversation(user, id);
  }

  @Post('conversations/:id/close')
  @HttpCode(200)
  close(@User() user: CurrentUser, @Param('id', ParseUUIDPipe) id: string): Promise<ConversationDto> {
    return this.chat.closeConversation(user, id);
  }
}
