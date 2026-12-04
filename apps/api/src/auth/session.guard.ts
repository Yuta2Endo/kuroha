import {
  Inject,
  Injectable,
  UnauthorizedException,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { ApiEnv, PublicUser } from '@kuroha/contracts';
import type { Request } from 'express';

import { API_ENV } from '../config/config.module';
import type { AuthContext } from './auth.types';
import { SessionCacheService } from './session-cache.service';
import { SessionRevocationService } from './session-revocation.service';

type BetterAuthUser = {
  id: string;
  name: string;
  email: string;
  emailVerified: boolean;
  image?: string | null;
  locale?: string | null;
  theme?: string | null;
  reduceMotion?: boolean | null;
  createdAt: string;
};

type BetterAuthSession = {
  id: string;
  token: string;
  userId: string;
  expiresAt: string;
  createdAt: string;
};

type BetterAuthSessionResponse = {
  user: BetterAuthUser;
  session: BetterAuthSession;
};

function toPublicUser(user: BetterAuthUser): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.name,
    locale: user.locale ?? 'en',
    preferences: {
      theme: user.theme ?? 'dark',
      reduceMotion: user.reduceMotion === true,
    },
    emailVerified: user.emailVerified,
    createdAt: user.createdAt,
  };
}

@Injectable()
export class SessionGuard implements CanActivate {
  constructor(
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(SessionCacheService) private readonly cache: SessionCacheService,
    @Inject(SessionRevocationService) private readonly revocation: SessionRevocationService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const cookie = request.headers.cookie;

    if (!cookie) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Sign in to continue.',
      });
    }

    const key = this.cache.keyFor(cookie);
    const now = Date.now();
    const cached = this.cache.get(key, now);

    if (cached) {
      let active: boolean;
      try {
        active = await this.revocation.isActive(cached.auth.sessionId);
      } catch {
        throw new UnauthorizedException({
          code: 'AUTH_UNAVAILABLE',
          message: 'Authentication is temporarily unavailable.',
        });
      }

      if (!active) {
        this.cache.remove(key);
        throw new UnauthorizedException({
          code: 'UNAUTHENTICATED',
          message: 'Sign in to continue.',
        });
      }

      if (this.cache.isFresh(cached, now)) {
        request.auth = { ...cached.auth, cookie };
        return true;
      }

      try {
        const validated = await this.validateWithWeb(cookie);
        this.cache.set(key, validated.auth, validated.sessionExpiresAt, Date.now());
        request.auth = { ...validated.auth, cookie };
        return true;
      } catch (error) {
        // A short web outage must not sign everyone out immediately. Serve the
        // last validated session only while it is inside the documented grace
        // window and the shared session row is still active.
        if (isAuthUnavailable(error) && this.cache.isWithinGrace(cached, now)) {
          request.auth = { ...cached.auth, cookie };
          return true;
        }
        throw error;
      }
    }

    const validated = await this.validateWithWeb(cookie);
    this.cache.set(key, validated.auth, validated.sessionExpiresAt, Date.now());
    request.auth = { ...validated.auth, cookie };
    return true;
  }

  private async validateWithWeb(
    cookie: string,
  ): Promise<{ auth: AuthContext; sessionExpiresAt: number }> {
    let response: Response;
    try {
      response = await fetch(`${this.env.AUTH_INTERNAL_URL}/get-session`, {
        method: 'GET',
        headers: {
          accept: 'application/json',
          cookie,
        },
        cache: 'no-store',
        signal: AbortSignal.timeout(10_000),
      });
    } catch {
      throw new UnauthorizedException({
        code: 'AUTH_UNAVAILABLE',
        message: 'Authentication is temporarily unavailable.',
      });
    }

    if (!response.ok) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Sign in to continue.',
      });
    }

    const payload = (await response.json().catch(() => null)) as BetterAuthSessionResponse | null;

    if (!payload?.user || !payload.session) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Sign in to continue.',
      });
    }

    const sessionExpiresAt = Date.parse(payload.session.expiresAt);
    if (!Number.isFinite(sessionExpiresAt) || sessionExpiresAt <= Date.now()) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Sign in to continue.',
      });
    }

    return {
      auth: {
        user: toPublicUser(payload.user),
        sessionId: payload.session.id,
        sessionToken: payload.session.token,
        sessionCreatedAt: payload.session.createdAt,
      },
      sessionExpiresAt,
    };
  }
}

function isAuthUnavailable(error: unknown): boolean {
  if (!(error instanceof UnauthorizedException)) {
    return false;
  }
  const response = error.getResponse();
  return (
    typeof response === 'object' &&
    response !== null &&
    (response as { code?: unknown }).code === 'AUTH_UNAVAILABLE'
  );
}
