import type { IncomingHttpHeaders } from 'node:http';
import { Injectable } from '@nestjs/common';
import type { Role } from '@ycyw/contracts';
import { fromNodeHeaders } from 'better-auth/node';
import { auth } from './auth.js';

export interface CurrentUser {
  id: string;
  name: string;
  role: Role;
  locale: string;
}

@Injectable()
export class IdentityService {
  /**
   * Retrouve l'utilisateur à partir du cookie de session.
   * La base est relue à chaque appel : une session fermée est donc refusée aussitôt.
   */
  async findUser(headers: IncomingHttpHeaders): Promise<CurrentUser | null> {
    const found = await auth.api.getSession({ headers: fromNodeHeaders(headers) });
    if (!found) return null;
    const { id, name, role, locale } = found.user;
    return { id, name, role: role as Role, locale };
  }
}
