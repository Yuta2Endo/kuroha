import {
  BadRequestException,
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import type { AuthContext } from '../auth/auth.types';
import { WIKI_PERMISSION_KEY } from './require-wiki-permission.decorator';
import type { WikiAccess, WikiPermission } from './tenancy.types';
import { WikiAccessService } from './wiki-access.service';

type WikiGuardRequest = Request & {
  auth?: AuthContext;
  wikiAccess?: WikiAccess;
  params: { wikiId?: string };
};

@Injectable()
export class WikiPermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(WikiAccessService) private readonly access: WikiAccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permission = this.reflector.getAllAndOverride<WikiPermission | undefined>(
      WIKI_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!permission) {
      return true;
    }

    const request = context.switchToHttp().getRequest<WikiGuardRequest>();
    const wikiId = request.params.wikiId;
    const auth = request.auth;

    if (!auth) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Sign in to continue.',
      });
    }
    if (!wikiId) {
      throw new BadRequestException({
        code: 'WIKI_ID_REQUIRED',
        message: 'A wiki identifier is required.',
      });
    }

    request.wikiAccess = await this.access.assertPermission(wikiId, auth.user.id, permission);
    return true;
  }
}
