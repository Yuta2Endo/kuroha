import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Request } from 'express';

import type { PlatformPermission } from '@kuroha/contracts';

import type { AuthContext } from '../auth/auth.types';
import { PlatformAccessService } from './platform-access.service';
import type { PlatformRequest } from './platform.types';
import { PLATFORM_PERMISSION_KEY } from './require-platform-permission.decorator';

type PlatformGuardRequest = Request &
  PlatformRequest & {
    auth?: AuthContext;
  };

@Injectable()
export class PlatformPermissionGuard implements CanActivate {
  constructor(
    @Inject(Reflector) private readonly reflector: Reflector,
    @Inject(PlatformAccessService) private readonly access: PlatformAccessService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const permission = this.reflector.getAllAndOverride<PlatformPermission | undefined>(
      PLATFORM_PERMISSION_KEY,
      [context.getHandler(), context.getClass()],
    );

    if (!permission) {
      const request = context.switchToHttp().getRequest<PlatformGuardRequest>();
      const auth = request.auth;
      if (!auth) {
        throw new UnauthorizedException({
          code: 'UNAUTHENTICATED',
          message: 'Sign in to continue.',
        });
      }
      request.platformAccess = await this.access.assertStaffAccess(auth.user.id);
      return true;
    }

    const request = context.switchToHttp().getRequest<PlatformGuardRequest>();
    const auth = request.auth;
    if (!auth) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Sign in to continue.',
      });
    }

    request.platformAccess = await this.access.assertPermission(auth.user.id, permission);
    return true;
  }
}
