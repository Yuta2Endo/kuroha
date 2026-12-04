import { randomUUID } from 'node:crypto';

import type { ExecutionContext } from '@nestjs/common';
import { lastValueFrom, of } from 'rxjs';

import {
  RequestContextInterceptor,
  buildContext,
} from '../src/database/request-context.interceptor';
import { RequestContextService } from '../src/database/request-context.service';

function executionContextFor(request: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
  } as unknown as ExecutionContext;
}

describe('RequestContextInterceptor', () => {
  it('runs the handler with the authenticated user and UUID Wiki param', async () => {
    const service = new RequestContextService();
    const interceptor = new RequestContextInterceptor(service);
    const userId = randomUUID();
    const wikiId = randomUUID();

    const result = await lastValueFrom(
      interceptor.intercept(
        executionContextFor({ auth: { user: { id: userId } }, params: { wikiId } }),
        { handle: () => of(service.get()) },
      ),
    );

    expect(result).toEqual({ userId, wikiId });
  });

  it('falls back to the Wiki resolved by the guard and ignores slug params', () => {
    const userId = randomUUID();
    const wikiId = randomUUID();

    expect(
      buildContext({
        auth: { user: { id: userId } },
        params: { slug: 'public-wiki' },
        wikiAccess: { wiki: { id: wikiId } },
      }),
    ).toEqual({ userId, wikiId });
  });

  it('does not invent a context for anonymous requests', () => {
    expect(buildContext({ params: {} })).toEqual({ userId: undefined, wikiId: undefined });
  });
});
