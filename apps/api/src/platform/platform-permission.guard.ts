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
import type { ApiEnv } from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';
import type { AuthContext } from '../auth/auth.types';
import { RequestContextService } from '../database/request-context.service';
import { StepUpService } from '../step-up/step-up.service';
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
    @Inject(StepUpService) private readonly stepUp: StepUpService,
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(RequestContextService) private readonly requestContext: RequestContextService,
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
      request.platformAccess = await this.requestContext.run({ system: true }, async () => {
        const access = await this.access.assertStaffAccess(auth.user.id);
        await this.enforceStepUp(request, auth);
        return access;
      });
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

    request.platformAccess = await this.requestContext.run({ system: true }, async () => {
      const access = await this.access.assertPermission(auth.user.id, permission);
      await this.enforceStepUp(request, auth);
      return access;
    });
    return true;
  }

  private async enforceStepUp(request: PlatformGuardRequest, auth: AuthContext): Promise<void> {
    const method = request.method.toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return;
    }
    if (!this.env.REQUIRE_PLATFORM_STEP_UP) {
      return;
    }
    await this.stepUp.requireGrant(auth.user.id, auth.sessionId);
  }
}
