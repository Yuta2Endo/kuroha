import {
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

const ARGON_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  outputLen: 32,
  parallelism: 1,
};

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

  async requireGrant(userId: string, sessionId: string): Promise<void> {
    const status = await this.status(userId, sessionId);

    if (!status.active) {
      throw new ForbiddenException({
        code: 'STEP_UP_REQUIRED',
        message: 'Confirm your password before performing this action.',
      });
    }
  }

  async confirm(userId: string, sessionId: string, password: string): Promise<StepUpStatus> {
    await this.enforceRateLimit(userId);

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
          message: 'This account has no password to confirm. Use a passkey to sign in again.',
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
       values ($1::uuid, null, 'auth.step_up', 'user', $1::text, null, '{}'::jsonb)`,
      [userId],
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
