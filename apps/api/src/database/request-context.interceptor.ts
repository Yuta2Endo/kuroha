import { Inject, Injectable } from '@nestjs/common';
import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import type { Observable } from 'rxjs';

import { PUBLIC_READ_KEY } from './public-read.decorator';
import { RequestContextService, type DatabaseRequestContext } from './request-context.service';

type ContextRequest = {
  auth?: { user: { id: string } };
  params?: Record<string, unknown>;
  wikiAccess?: { wiki: { id: string } };
  platformAccess?: unknown;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Runs handlers with a database tenant context.
 *
 * Guards have already run, so `request.auth` and `request.platformAccess` are
 * trusted. A platform-wide context is set only for platform routes without a
 * Wiki id; routes that name a Wiki stay tenant-scoped so support access cannot
 * silently become a global bypass.
 */
@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  constructor(
    @Inject(RequestContextService) private readonly context: RequestContextService,
    @Inject(Reflector) private readonly reflector: Reflector,
  ) {}

  intercept(executionContext: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = executionContext.switchToHttp().getRequest<ContextRequest>();
    const context: DatabaseRequestContext = buildContext(request);

    const isPublic =
      this.reflector.getAllAndOverride<boolean>(PUBLIC_READ_KEY, [
        executionContext.getHandler(),
        executionContext.getClass(),
      ]) === true;

    if (isPublic) {
      context.public = true;
    }

    if (!context.userId && !context.wikiId && !context.public) {
      return next.handle();
    }

    return this.context.run(context, () => next.handle());
  }
}

export function buildContext(request: ContextRequest): DatabaseRequestContext {
  const wikiParam = request.params?.wikiId;
  const routeWikiId =
    typeof wikiParam === 'string' && UUID_PATTERN.test(wikiParam) ? wikiParam : undefined;
  const wikiId = routeWikiId ?? request.wikiAccess?.wiki.id;
  const platform = request.platformAccess !== undefined && routeWikiId === undefined;

  return {
    userId: request.auth?.user.id,
    wikiId,
    ...(platform ? { platform: true } : {}),
  };
}
