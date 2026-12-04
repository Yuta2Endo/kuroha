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
  constructor(@Inject(API_ENV) private readonly env: ApiEnv) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const request = context.switchToHttp().getRequest<Request>();
    const cookie = request.headers.cookie;

    if (!cookie) {
      throw new UnauthorizedException({
        code: 'UNAUTHENTICATED',
        message: 'Sign in to continue.',
      });
    }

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

    const auth: AuthContext = {
      user: toPublicUser(payload.user),
      sessionId: payload.session.id,
      sessionToken: payload.session.token,
    };
    request.auth = auth;
    return true;
  }
}
