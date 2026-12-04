import { randomUUID } from 'node:crypto';

import type { ExecutionContext } from '@nestjs/common';
import type { Reflector } from '@nestjs/core';
import { lastValueFrom, of } from 'rxjs';

import {
  RequestContextInterceptor,
  buildContext,
} from '../src/database/request-context.interceptor';
import { RequestContextService } from '../src/database/request-context.service';

function executionContextFor(request: unknown): ExecutionContext {
  return {
    switchToHttp: () => ({ getRequest: () => request }),
    getHandler: () => undefined,
    getClass: () => undefined,
  } as unknown as ExecutionContext;
}

function reflectorReturning(value: boolean | undefined): Reflector {
  return { getAllAndOverride: () => value } as unknown as Reflector;
}

describe('RequestContextInterceptor', () => {
  it('runs the handler with the authenticated user and UUID Wiki param', async () => {
    const service = new RequestContextService();
    const interceptor = new RequestContextInterceptor(service, reflectorReturning(undefined));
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

  it('runs public read handlers with a public context even without a user', async () => {
    const service = new RequestContextService();
    const interceptor = new RequestContextInterceptor(service, reflectorReturning(true));

    const result = await lastValueFrom(
      interceptor.intercept(executionContextFor({ params: { slug: 'public-wiki' } }), {
        handle: () => of(service.get()),
      }),
    );

    expect(result).toEqual({ userId: undefined, wikiId: undefined, public: true });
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

  it('sets platform context only on platform routes without a Wiki id', () => {
    const userId = randomUUID();
    const wikiId = randomUUID();

    expect(buildContext({ auth: { user: { id: userId } }, platformAccess: {} })).toEqual({
      userId,
      wikiId: undefined,
      platform: true,
    });

    expect(
      buildContext({
        auth: { user: { id: userId } },
        params: { wikiId },
        platformAccess: {},
      }),
    ).toEqual({ userId, wikiId });
  });

  it('does not invent a context for anonymous requests', () => {
    expect(buildContext({ params: {} })).toEqual({ userId: undefined, wikiId: undefined });
  });
});
