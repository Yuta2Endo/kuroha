import { Inject, Injectable } from '@nestjs/common';
import type { CallHandler, ExecutionContext, NestInterceptor } from '@nestjs/common';
import type { Observable } from 'rxjs';

import { RequestContextService, type DatabaseRequestContext } from './request-context.service';

type ContextRequest = {
  auth?: { user: { id: string } };
  params?: Record<string, unknown>;
  wikiAccess?: { wiki: { id: string } };
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/**
 * Runs authenticated handlers with a database tenant context.
 *
 * Guards have already run, so `request.auth` is trusted. `wikiAccess` is set by
 * WikiPermissionGuard; UUID route params cover Wiki routes that only check
 * membership inside the service. Platform context is intentionally not set
 * here: a platform-wide bypass needs a scoped Stage D design.
 */
@Injectable()
export class RequestContextInterceptor implements NestInterceptor {
  constructor(@Inject(RequestContextService) private readonly context: RequestContextService) {}

  intercept(executionContext: ExecutionContext, next: CallHandler): Observable<unknown> {
    const request = executionContext.switchToHttp().getRequest<ContextRequest>();
    const context = buildContext(request);

    if (!context.userId && !context.wikiId) {
      return next.handle();
    }

    return this.context.run(context, () => next.handle());
  }
}

export function buildContext(request: ContextRequest): DatabaseRequestContext {
  const wikiParam = request.params?.wikiId;
  const wikiId =
    typeof wikiParam === 'string' && UUID_PATTERN.test(wikiParam)
      ? wikiParam
      : request.wikiAccess?.wiki.id;

  return {
    userId: request.auth?.user.id,
    wikiId,
  };
}
