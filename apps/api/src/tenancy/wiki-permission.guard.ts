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
import type { ApiEnv } from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';
import { RequestContextService } from '../database/request-context.service';
import { StepUpService } from '../step-up/step-up.service';
import { WIKI_PERMISSION_KEY } from './require-wiki-permission.decorator';
import type { WikiAccess, WikiPermission } from './tenancy.types';
import { WikiAccessService } from './wiki-access.service';

const STEP_UP_PERMISSIONS = new Set<WikiPermission>([
  'wiki:update',
  'wiki:manage_members',
  'wiki:manage_domains',
  'wiki:manage_lifecycle',
  'wiki:export',
  'page:review',
  'page:publish',
  'media:manage',
  'search:reindex',
  'community:moderate',
  'community:settings',
]);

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
    @Inject(StepUpService) private readonly stepUp: StepUpService,
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(RequestContextService) private readonly requestContext: RequestContextService,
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

    // Authorization lookups must see the requested Wiki even when the request
    // itself will run with a narrower public or tenant context.
    await this.requestContext.run({ system: true }, async () => {
      request.wikiAccess = await this.access.assertPermission(wikiId, auth.user.id, permission);
      await this.enforceStepUp(request, auth, permission);
    });
    return true;
  }

  private async enforceStepUp(
    request: WikiGuardRequest,
    auth: AuthContext,
    permission: WikiPermission,
  ): Promise<void> {
    const method = request.method.toUpperCase();
    if (method === 'GET' || method === 'HEAD' || method === 'OPTIONS') {
      return;
    }
    if (!this.env.REQUIRE_WIKI_STEP_UP || !STEP_UP_PERMISSIONS.has(permission)) {
      return;
    }
    await this.stepUp.requireGrant(auth.user.id, auth.sessionId, permission);
  }
}
