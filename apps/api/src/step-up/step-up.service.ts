import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { verify } from '@node-rs/argon2';

import type { ApiEnv } from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';
import { DatabaseService } from '../database/database.service';

export type StepUpStatus = {
  active: boolean;
  expiresAt: string | null;
};

export type StepUpConfirmation = {
  password?: string;
  code?: string;
  cookie?: string;
};

const ARGON_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  outputLen: 32,
  parallelism: 1,
};

const TOTP_TIMEOUT_MS = 10_000;

@Injectable()
export class StepUpService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  async status(userId: string, sessionId: string): Promise<StepUpStatus> {
    await this.database.query(
      'delete from step_up_grants where session_id = $1 and expires_at <= now()',
      [sessionId],
    );

    const result = await this.database.query<{ expires_at: Date }>(
      `select expires_at
         from step_up_grants
        where user_id = $1 and session_id = $2 and expires_at > now()
        limit 1`,
      [userId, sessionId],
    );

    if (result.rows.length === 0) {
      return { active: false, expiresAt: null };
    }

    return { active: true, expiresAt: result.rows[0]!.expires_at.toISOString() };
  }

  async revoke(userId: string, sessionId: string): Promise<StepUpStatus> {
    return this.database.withTransaction(async (client) => {
      const removed = await client.query<{ session_id: string }>(
        'delete from step_up_grants where user_id = $1 and session_id = $2 returning session_id',
        [userId, sessionId],
      );

      if (removed.rows.length > 0) {
        await client.query(
          `insert into audit_events
             (actor_user_id, wiki_id, action, target_type, target_id, reason, metadata_redacted)
           values ($1::uuid, null, 'auth.step_up_revoked', 'user', $1::text, null, '{}'::jsonb)`,
          [userId],
        );
      }

      return { active: false, expiresAt: null };
    });
  }

  async requireGrant(userId: string, sessionId: string): Promise<void> {
    const status = await this.status(userId, sessionId);

    if (!status.active) {
      throw new ForbiddenException({
        code: 'STEP_UP_REQUIRED',
        message: 'Confirm your password or authenticator code before performing this action.',
      });
    }
  }

  async confirm(
    userId: string,
    sessionId: string,
    input: StepUpConfirmation,
  ): Promise<StepUpStatus> {
    await this.enforceRateLimit(userId);

    const hasPassword = typeof input.password === 'string' && input.password.length > 0;
    const hasCode = typeof input.code === 'string' && input.code.length > 0;

    if (hasPassword === hasCode) {
      throw new BadRequestException({
        code: 'STEP_UP_METHOD_REQUIRED',
        message: 'Provide either your password or a six-digit authenticator code.',
      });
    }

    if (hasCode) {
      return this.confirmTotp(userId, sessionId, input.code!, input.cookie);
    }

    return this.confirmPassword(userId, sessionId, input.password!);
  }

  private async confirmPassword(
    userId: string,
    sessionId: string,
    password: string,
  ): Promise<StepUpStatus> {
    const account = await this.database.query<{ password: string }>(
      `select password
         from account
        where "userId" = $1 and "providerId" = 'credential' and password is not null
        order by "createdAt" asc
        limit 1`,
      [userId],
    );

    const passwordHash = account.rows[0]?.password;

    if (!passwordHash) {
      throw new HttpException(
        {
          code: 'STEP_UP_UNAVAILABLE',
          message: 'This account has no password to confirm. Use an authenticator code instead.',
        },
        400,
      );
    }

    const valid = await verify(passwordHash, password, ARGON_OPTIONS).catch(() => false);

    if (!valid) {
      throw new UnauthorizedException({
        code: 'STEP_UP_INVALID_CREDENTIALS',
        message: 'The password is not correct.',
      });
    }

    return this.grant(userId, sessionId, 'password');
  }

  private async confirmTotp(
    userId: string,
    sessionId: string,
    code: string,
    cookie: string | undefined,
  ): Promise<StepUpStatus> {
    if (!cookie) {
      throw new HttpException(
        {
          code: 'STEP_UP_UNAVAILABLE',
          message: 'Sign in again before confirming an authenticator code.',
        },
        400,
      );
    }

    let response: Response;
    try {
      response = await fetch(`${this.env.AUTH_INTERNAL_URL}/two-factor/verify-totp`, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json',
          cookie,
        },
        body: JSON.stringify({ code }),
        cache: 'no-store',
        signal: AbortSignal.timeout(TOTP_TIMEOUT_MS),
      });
    } catch {
      throw new HttpException(
        {
          code: 'STEP_UP_UNAVAILABLE',
          message: 'Authenticator verification is temporarily unavailable. Try again.',
        },
        503,
      );
    }

    const payload = (await response.json().catch(() => null)) as { code?: string } | null;
    const errorCode = payload?.code ?? '';

    if (!response.ok) {
      if (errorCode === 'TOTP_NOT_ENABLED' || errorCode === 'TWO_FACTOR_NOT_ENABLED') {
        throw new HttpException(
          {
            code: 'STEP_UP_TOTP_UNAVAILABLE',
            message: 'Authenticator confirmation is not enabled for this account.',
          },
          400,
        );
      }

      if (errorCode === 'INVALID_CODE' || response.status === 401) {
        throw new UnauthorizedException({
          code: 'STEP_UP_INVALID_CODE',
          message: 'The authenticator code is not correct.',
        });
      }

      if (errorCode === 'ACCOUNT_TEMPORARILY_LOCKED') {
        throw new HttpException(
          {
            code: 'STEP_UP_TOTP_LOCKED',
            message: 'Too many failed codes. Authenticator confirmation is temporarily locked.',
          },
          429,
        );
      }

      throw new HttpException(
        {
          code: 'STEP_UP_UNAVAILABLE',
          message: 'Authenticator verification is temporarily unavailable. Try again.',
        },
        503,
      );
    }

    return this.grant(userId, sessionId, 'totp');
  }

  private async grant(
    userId: string,
    sessionId: string,
    method: 'password' | 'totp',
  ): Promise<StepUpStatus> {
    const ttlSeconds = this.env.STEP_UP_TTL_SECONDS;
    const granted = await this.database.query<{ expires_at: Date }>(
      `insert into step_up_grants (user_id, session_id, expires_at)
       values ($1, $2, now() + make_interval(secs => $3))
       on conflict (session_id) do update
         set user_id = excluded.user_id,
             expires_at = excluded.expires_at,
             created_at = now()
       returning expires_at`,
      [userId, sessionId, ttlSeconds],
    );

    await this.database.query(
      `insert into audit_events
         (actor_user_id, wiki_id, action, target_type, target_id, reason, metadata_redacted)
       values ($1::uuid, null, 'auth.step_up', 'user', $1::text, null, $2::jsonb)`,
      [userId, JSON.stringify({ method })],
    );

    return { active: true, expiresAt: granted.rows[0]!.expires_at.toISOString() };
  }

  private async enforceRateLimit(userId: string): Promise<void> {
    const windowSeconds = 900;
    const max = 10;
    const result = await this.database.query<{ count: number }>(
      `insert into auth_rate_limits (rate_key, window_start, count)
       values ($1, now(), 1)
       on conflict (rate_key) do update
         set count = case
               when auth_rate_limits.window_start < now() - make_interval(secs => $2) then 1
               else auth_rate_limits.count + 1
             end,
             window_start = case
               when auth_rate_limits.window_start < now() - make_interval(secs => $2) then now()
               else auth_rate_limits.window_start
             end
       returning count`,
      [`step-up:${userId}`, windowSeconds],
    );

    if ((result.rows[0]?.count ?? 0) > max) {
      throw new HttpException(
        {
          code: 'STEP_UP_RATE_LIMITED',
          message: 'Too many confirmation attempts. Try again later.',
        },
        429,
      );
    }
  }
}
