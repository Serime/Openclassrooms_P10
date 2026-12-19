import { type CanActivate, createParamDecorator, type ExecutionContext, Injectable } from '@nestjs/common';
import type { Request } from 'express';
import { AppError } from '../app-error.js';
import { type CurrentUser, IdentityService } from './identity.service.js';

type AuthenticatedRequest = Request & { user?: CurrentUser };

/** Refuse toute requête REST sans session valide. */
@Injectable()
export class SessionGuard implements CanActivate {
  constructor(private readonly identity: IdentityService) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<AuthenticatedRequest>();
    const user = await this.identity.findUser(request.headers);
    if (!user) throw new AppError('UNAUTHENTICATED', 'Connectez-vous pour continuer.');
    request.user = user;
    return true;
  }
}

/** Donne l'utilisateur vérifié par SessionGuard : méthode(@User() user: CurrentUser). */
export const User = createParamDecorator(
  (_data: unknown, context: ExecutionContext) => context.switchToHttp().getRequest<AuthenticatedRequest>().user,
);
