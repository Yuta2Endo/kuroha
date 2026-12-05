import {
  BadRequestException,
  ForbiddenException,
  HttpException,
  Inject,
  Injectable,
  UnauthorizedException,
} from '@nestjs/common';
import { verify } from '@node-rs/argon2';
import {
  generateAuthenticationOptions,
  verifyAuthenticationResponse,
  type AuthenticationResponseJSON,
  type AuthenticatorTransportFuture,
  type PublicKeyCredentialRequestOptionsJSON,
} from '@simplewebauthn/server';
import type { PoolClient } from 'pg';

import type { ApiEnv } from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';
import { DatabaseService } from '../database/database.service';
import { isStepUpScope, type StepUpScope } from './step-up.scope';

export type StepUpStatus = {
  active: boolean;
  expiresAt: string | null;
  scopes: StepUpScope[];
};

export type StepUpMethod = 'password' | 'totp' | 'passkey';

export type StepUpMethods = {
  methods: StepUpMethod[];
};

export type StepUpConfirmation = {
  password?: string;
  code?: string;
  cookie?: string;
  scope: string;
};

type PasskeyRow = {
  id: string;
  credentialID: string;
  publicKey: string;
  counter: number;
  transports: string | null;
};

const ARGON_OPTIONS = {
  memoryCost: 19_456,
  timeCost: 2,
  outputLen: 32,
  parallelism: 1,
};

const TOTP_TIMEOUT_MS = 10_000;
const PASSKEY_TIMEOUT_MS = 60_000;
const PASSKEY_CHALLENGE_TTL_SECONDS = 300;
const PASSKEY_CHALLENGE_LIMIT = 5;

function readClientChallenge(response: Record<string, unknown>): string | null {
  const inner = response.response;

  if (!inner || typeof inner !== 'object') {
    return null;
  }

  const clientDataJSON = (inner as Record<string, unknown>).clientDataJSON;

  if (typeof clientDataJSON !== 'string' || clientDataJSON.length === 0) {
    return null;
  }

  try {
    const parsed: unknown = JSON.parse(Buffer.from(clientDataJSON, 'base64url').toString('utf8'));

    if (!parsed || typeof parsed !== 'object') {
      return null;
    }

    const challenge = (parsed as Record<string, unknown>).challenge;

    return typeof challenge === 'string' && challenge.length > 0 ? challenge : null;
  } catch {
    return null;
  }
}

type ActiveGrantRow = {
  expires_at: Date | null;
  scopes: string[] | null;
};

const ACTIVE_GRANTS_SQL = `select max(expires_at) as expires_at,
                                  array_agg(scope order by scope) as scopes
                             from step_up_grants
                            where user_id = $1 and session_id = $2 and expires_at > now()`;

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

    const result = await this.database.query<ActiveGrantRow>(ACTIVE_GRANTS_SQL, [
      userId,
      sessionId,
    ]);

    return this.toStatus(result.rows[0]);
  }

  async methods(userId: string): Promise<StepUpMethods> {
    const result = await this.database.query<{
      has_password: boolean;
      has_totp: boolean;
      has_passkey: boolean;
    }>(
      `select exists(
                select 1
                  from account
                 where "userId" = $1 and "providerId" = 'credential' and password is not null
              ) as has_password,
              coalesce(
                (select "twoFactorEnabled" from "user" where id = $1),
                false
              ) as has_totp,
              exists(select 1 from "passkey" where "userId" = $1) as has_passkey`,
      [userId],
    );

    const row = result.rows[0];
    const methods: StepUpMethod[] = [];

    if (row?.has_password) {
      methods.push('password');
    }
    if (row?.has_totp) {
      methods.push('totp');
    }
    if (row?.has_passkey) {
      methods.push('passkey');
    }

    return { methods };
  }

  async revoke(userId: string, sessionId: string): Promise<StepUpStatus> {
    return this.database.withTransaction(async (client) => {
      const removed = await client.query<{ session_id: string }>(
        'delete from step_up_grants where user_id = $1 and session_id = $2 returning session_id',
        [userId, sessionId],
      );
      await client.query(
        'delete from step_up_passkey_challenges where user_id = $1 and session_id = $2',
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

      return { active: false, expiresAt: null, scopes: [] };
    });
  }

  async requireGrant(userId: string, sessionId: string, scope?: StepUpScope): Promise<void> {
    if (!scope) {
      // Every privileged mutation must name its permission. Reaching this path
      // means a guarded route forgot to declare one, so deny instead of falling
      // back to a session-wide grant.
      throw this.stepUpRequired();
    }

    const status = await this.status(userId, sessionId);

    if (!status.active || !status.scopes.includes(scope)) {
      throw this.stepUpRequired(scope);
    }
  }

  private stepUpRequired(scope?: StepUpScope): ForbiddenException {
    return new ForbiddenException({
      code: 'STEP_UP_REQUIRED',
      message:
        'Confirm with your password, authenticator code, or passkey before performing this action.',
      ...(scope ? { scope } : {}),
    });
  }

  async confirm(
    userId: string,
    sessionId: string,
    input: StepUpConfirmation,
  ): Promise<StepUpStatus> {
    await this.enforceRateLimit(userId);
    const scope = this.resolveScope(input.scope);

    const hasPassword = typeof input.password === 'string' && input.password.length > 0;
    const hasCode = typeof input.code === 'string' && input.code.length > 0;

    if (hasPassword === hasCode) {
      throw new BadRequestException({
        code: 'STEP_UP_METHOD_REQUIRED',
        message: 'Provide either your password or a six-digit authenticator code.',
      });
    }

    if (hasCode) {
      return this.confirmTotp(userId, sessionId, input.code!, input.cookie, scope);
    }

    return this.confirmPassword(userId, sessionId, input.password!, scope);
  }

  async passkeyOptions(
    userId: string,
    sessionId: string,
    scopeInput: string,
  ): Promise<PublicKeyCredentialRequestOptionsJSON> {
    await this.database.query('delete from step_up_passkey_challenges where expires_at <= now()');

    const passkeys = await this.database.query<PasskeyRow>(
      `select id, "credentialID", "publicKey", counter, transports
         from "passkey"
        where "userId" = $1
        order by "createdAt" asc`,
      [userId],
    );

    if (passkeys.rows.length === 0) {
      throw new HttpException(
        {
          code: 'STEP_UP_PASSKEY_UNAVAILABLE',
          message: 'No passkey is registered for this account.',
        },
        400,
      );
    }

    const scope = this.resolveScope(scopeInput);

    const options = await generateAuthenticationOptions({
      rpID: this.passkeyRpId(),
      allowCredentials: passkeys.rows.map((passkey) => ({
        id: passkey.credentialID,
        ...(passkey.transports ? { transports: parseTransports(passkey.transports) } : {}),
      })),
      timeout: PASSKEY_TIMEOUT_MS,
      userVerification: 'required',
    });

    await this.database.withTransaction(async (client) => {
      await client.query(
        `delete from step_up_passkey_challenges
          where session_id = $1
            and (expires_at <= now()
                 or id in (select id
                             from step_up_passkey_challenges
                            where session_id = $1
                            order by created_at desc
                            offset $2))`,
        [sessionId, PASSKEY_CHALLENGE_LIMIT - 1],
      );

      await client.query(
        `insert into step_up_passkey_challenges (user_id, session_id, challenge, scope, expires_at)
         values ($1, $2, $3, $4, now() + make_interval(secs => $5))`,
        [userId, sessionId, options.challenge, scope, PASSKEY_CHALLENGE_TTL_SECONDS],
      );
    });

    return options;
  }

  async confirmPasskey(
    userId: string,
    sessionId: string,
    response: Record<string, unknown>,
  ): Promise<StepUpStatus> {
    await this.enforceRateLimit(userId);

    const submittedChallenge = readClientChallenge(response);

    if (!submittedChallenge) {
      throw new HttpException(
        {
          code: 'STEP_UP_PASSKEY_CHALLENGE_INVALID',
          message: 'Passkey confirmation expired. Try again.',
        },
        400,
      );
    }

    const challenge = await this.database.query<{ challenge: string; scope: string }>(
      `delete from step_up_passkey_challenges
        where user_id = $1 and session_id = $2 and challenge = $3 and expires_at > now()
        returning challenge, scope`,
      [userId, sessionId, submittedChallenge],
    );

    if (challenge.rows.length === 0) {
      throw new HttpException(
        {
          code: 'STEP_UP_PASSKEY_CHALLENGE_INVALID',
          message: 'Passkey confirmation expired. Try again.',
        },
        400,
      );
    }

    const credentialId = typeof response.id === 'string' ? response.id : '';

    if (!credentialId) {
      throw new UnauthorizedException({
        code: 'STEP_UP_PASSKEY_INVALID',
        message: 'The passkey assertion is not valid.',
      });
    }

    const passkey = await this.database.query<PasskeyRow>(
      `select id, "credentialID", "publicKey", counter, transports
         from "passkey"
        where "userId" = $1 and "credentialID" = $2
        limit 1`,
      [userId, credentialId],
    );

    const stored = passkey.rows[0];

    if (!stored) {
      throw new UnauthorizedException({
        code: 'STEP_UP_PASSKEY_INVALID',
        message: 'That passkey is not registered for this account.',
      });
    }

    let verified = false;
    let newCounter = stored.counter;
    let userVerified = false;

    try {
      const verification = await verifyAuthenticationResponse({
        response: response as unknown as AuthenticationResponseJSON,
        expectedChallenge: challenge.rows[0]!.challenge,
        expectedOrigin: this.passkeyOrigin(),
        expectedRPID: this.passkeyRpId(),
        credential: {
          id: stored.credentialID,
          publicKey: Buffer.from(stored.publicKey, 'base64'),
          counter: stored.counter,
          ...(stored.transports ? { transports: parseTransports(stored.transports) } : {}),
        },
        requireUserVerification: true,
      });

      verified =
        verification.verified &&
        verification.authenticationInfo.credentialID === stored.credentialID;
      newCounter = verification.authenticationInfo.newCounter;
      userVerified = verification.authenticationInfo.userVerified;
    } catch {
      verified = false;
    }

    if (!verified || !userVerified) {
      throw new UnauthorizedException({
        code: 'STEP_UP_PASSKEY_INVALID',
        message: 'The passkey assertion is not valid.',
      });
    }

    return this.database.withTransaction(async (client) => {
      await client.query('update "passkey" set counter = $1 where id = $2 and "userId" = $3', [
        newCounter,
        stored.id,
        userId,
      ]);

      return this.writeGrant(client, userId, sessionId, 'passkey', challenge.rows[0]!.scope);
    });
  }

  private passkeyRpId(): string {
    return this.env.PASSKEY_RP_ID ?? new URL(this.env.WEB_ORIGIN).hostname;
  }

  private passkeyOrigin(): string {
    return (this.env.PASSKEY_ORIGIN ?? this.env.WEB_ORIGIN).replace(/\/$/, '');
  }

  private async confirmPassword(
    userId: string,
    sessionId: string,
    password: string,
    scope: StepUpScope,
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

    return this.grant(userId, sessionId, 'password', scope);
  }

  private async confirmTotp(
    userId: string,
    sessionId: string,
    code: string,
    cookie: string | undefined,
    scope: StepUpScope,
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
          origin: this.env.WEB_ORIGIN,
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

      if (response.status === 429) {
        throw this.rateLimited(
          'Too many authenticator attempts. Try again later.',
          parseRetryAfter(response.headers.get('retry-after')),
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

    return this.grant(userId, sessionId, 'totp', scope);
  }

  private async grant(
    userId: string,
    sessionId: string,
    method: StepUpMethod,
    scope: StepUpScope,
  ): Promise<StepUpStatus> {
    return this.database.withTransaction((client) =>
      this.writeGrant(client, userId, sessionId, method, scope),
    );
  }

  private async writeGrant(
    client: PoolClient,
    userId: string,
    sessionId: string,
    method: StepUpMethod,
    scope: string,
  ): Promise<StepUpStatus> {
    const ttlSeconds = this.env.STEP_UP_TTL_SECONDS;
    await client.query(
      `insert into step_up_grants (user_id, session_id, scope, expires_at)
       values ($1, $2, $3, now() + make_interval(secs => $4))
       on conflict (session_id, scope) do update
         set user_id = excluded.user_id,
             expires_at = excluded.expires_at,
             created_at = now()`,
      [userId, sessionId, scope, ttlSeconds],
    );

    await client.query(
      `insert into audit_events
         (actor_user_id, wiki_id, action, target_type, target_id, reason, metadata_redacted)
       values ($1::uuid, null, 'auth.step_up', 'user', $1::text, null, $2::jsonb)`,
      [userId, JSON.stringify({ method, scope })],
    );

    const active = await client.query<ActiveGrantRow>(ACTIVE_GRANTS_SQL, [userId, sessionId]);

    return this.toStatus(active.rows[0]);
  }

  private resolveScope(value: string): StepUpScope {
    const scope = value.trim();

    if (!isStepUpScope(scope)) {
      throw new BadRequestException({
        code: 'STEP_UP_SCOPE_INVALID',
        message: 'The step-up scope is not valid.',
      });
    }

    return scope;
  }

  private toStatus(row: ActiveGrantRow | undefined): StepUpStatus {
    if (!row?.expires_at) {
      return { active: false, expiresAt: null, scopes: [] };
    }

    const scopes = (row.scopes ?? []).filter((scope): scope is StepUpScope => isStepUpScope(scope));

    return {
      active: true,
      expiresAt: row.expires_at.toISOString(),
      scopes,
    };
  }

  private async enforceRateLimit(userId: string): Promise<void> {
    const windowSeconds = 900;
    const max = 10;
    const result = await this.database.query<{ count: number; window_start: Date }>(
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
       returning count, window_start`,
      [`step-up:${userId}`, windowSeconds],
    );

    if ((result.rows[0]?.count ?? 0) > max) {
      const startedAt = result.rows[0]?.window_start?.getTime() ?? Date.now();
      const elapsed = Math.floor((Date.now() - startedAt) / 1000);
      throw this.rateLimited(
        'Too many confirmation attempts. Try again later.',
        Math.max(1, windowSeconds - elapsed),
      );
    }
  }

  private rateLimited(message: string, retryAfterSeconds?: number): HttpException {
    return new HttpException(
      {
        code: 'STEP_UP_RATE_LIMITED',
        message,
        ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
      },
      429,
    );
  }
}

function parseRetryAfter(value: string | null): number | undefined {
  if (!value) {
    return undefined;
  }

  const seconds = Number(value);
  return Number.isInteger(seconds) && seconds > 0 ? seconds : undefined;
}

function parseTransports(value: string): AuthenticatorTransportFuture[] {
  return value
    .split(',')
    .map((transport) => transport.trim())
    .filter((transport): transport is AuthenticatorTransportFuture => transport.length > 0);
}
