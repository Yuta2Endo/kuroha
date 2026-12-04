import { randomUUID } from 'node:crypto';

import {
  BadRequestException,
  ForbiddenException,
  Inject,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import type { Request } from 'express';

import type {
  ApiEnv,
  AuthSession,
  PublicUser,
  RecoveryResponse,
  RegisterResponse,
} from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';
import { DatabaseService } from '../database/database.service';
import { AuthEventService } from './auth-event.service';
import { RateLimitService } from './rate-limit.service';
import { SessionService, mapUser, type UserRow } from './session.service';
import type { LoginDto, RecoveryConfirmDto, RegisterDto, UpdateProfileDto } from './dto/auth.dto';
import {
  DUMMY_PASSWORD_HASH,
  addMinutes,
  createOpaqueToken,
  hashPassword,
  hashToken,
  hashValue,
  normalizeEmail,
  requestMetadata,
  verifyPassword,
} from './auth.utils';

const GENERIC_REGISTER_MESSAGE =
  'If the address can be registered, check your email for the next step.';
const GENERIC_RECOVERY_MESSAGE =
  'If the address belongs to a verified account, a recovery link has been sent.';
const INVALID_CREDENTIALS_MESSAGE = 'Email or password is incorrect.';

export type LoginResult = {
  user: PublicUser;
  sessionToken: string;
  csrfToken: string;
};

export type RegisterResult = {
  response: RegisterResponse;
  csrfToken: string;
};

export type RecoveryResult = {
  response: RecoveryResponse;
  csrfToken: string;
};

@Injectable()
export class AuthService {
  constructor(
    @Inject(API_ENV) private readonly env: ApiEnv,
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(SessionService) private readonly sessions: SessionService,
    @Inject(AuthEventService) private readonly authEvents: AuthEventService,
    @Inject(RateLimitService) private readonly rateLimit: RateLimitService,
  ) {}

  createCsrfToken(): string {
    return createOpaqueToken();
  }

  async register(dto: RegisterDto, request: Request): Promise<RegisterResult> {
    const email = normalizeEmail(dto.email);
    const displayName = dto.displayName.trim();
    const metadata = requestMetadata(request);

    if (displayName.length === 0) {
      throw new BadRequestException({
        code: 'INVALID_DISPLAY_NAME',
        message: 'Display name is required.',
      });
    }

    await this.rateLimit.enforce(
      [`register:ip:${metadata.ipHash}`, `register:email:${hashValue(email)}`],
      this.env.AUTH_REGISTER_RATE_LIMIT_MAX,
      60 * 60,
    );

    const passwordHash = await hashPassword(dto.password);
    const existing = await this.database.query<{ id: string }>(
      'SELECT id FROM users WHERE email_normalized = $1 LIMIT 1',
      [email],
    );

    if (existing.rows[0]) {
      await this.authEvents.record({
        eventType: 'register_existing_email',
        email,
        ipHash: metadata.ipHash,
        userAgent: metadata.userAgent,
      });

      return {
        response: { status: 'accepted', message: GENERIC_REGISTER_MESSAGE },
        csrfToken: this.createCsrfToken(),
      };
    }

    const userId = randomUUID();
    const verificationToken = createOpaqueToken();

    try {
      await this.database.withTransaction(async (client) => {
        await client.query(
          `
            INSERT INTO users (id, email_normalized, email_display, display_name, password_hash)
            VALUES ($1, $2, $3, $4, $5)
          `,
          [userId, email, dto.email.trim(), displayName, passwordHash],
        );

        await client.query(
          `
            INSERT INTO email_verification_tokens (user_id, token_hash, expires_at)
            VALUES ($1, $2, $3)
          `,
          [userId, hashToken(verificationToken), addMinutes(new Date(), 24 * 60)],
        );
      });
    } catch (error) {
      if (isUniqueViolation(error)) {
        return {
          response: { status: 'accepted', message: GENERIC_REGISTER_MESSAGE },
          csrfToken: this.createCsrfToken(),
        };
      }
      throw error;
    }

    await this.authEvents.record({
      userId,
      eventType: 'register_created',
      email,
      ipHash: metadata.ipHash,
      userAgent: metadata.userAgent,
    });

    return {
      response: {
        status: 'accepted',
        message: GENERIC_REGISTER_MESSAGE,
        ...(this.env.AUTH_DEV_EXPOSE_TOKENS ? { devVerificationToken: verificationToken } : {}),
      },
      csrfToken: this.createCsrfToken(),
    };
  }

  async login(dto: LoginDto, request: Request): Promise<LoginResult> {
    const email = normalizeEmail(dto.email);
    const metadata = requestMetadata(request);

    await this.rateLimit.enforce(
      [`login:ip:${metadata.ipHash}`, `login:email:${hashValue(email)}`],
      this.env.AUTH_RATE_LIMIT_MAX,
      this.env.AUTH_RATE_LIMIT_WINDOW_SECONDS,
    );

    const result = await this.database.query<UserRow>(
      'SELECT * FROM users WHERE email_normalized = $1 LIMIT 1',
      [email],
    );
    const user = result.rows[0];

    if (!user) {
      await verifyPassword(DUMMY_PASSWORD_HASH, dto.password);
      await this.authEvents.record({
        eventType: 'login_failed',
        email,
        ipHash: metadata.ipHash,
        userAgent: metadata.userAgent,
        metadata: { reason: 'unknown_email' },
      });
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: INVALID_CREDENTIALS_MESSAGE,
      });
    }

    const passwordValid = await verifyPassword(user.password_hash, dto.password);

    if (!passwordValid) {
      await this.authEvents.record({
        userId: user.id,
        eventType: 'login_failed',
        email,
        ipHash: metadata.ipHash,
        userAgent: metadata.userAgent,
        metadata: { reason: 'wrong_password' },
      });
      throw new UnauthorizedException({
        code: 'INVALID_CREDENTIALS',
        message: INVALID_CREDENTIALS_MESSAGE,
      });
    }

    if (user.status !== 'active') {
      throw new ForbiddenException({
        code: 'ACCOUNT_UNAVAILABLE',
        message: 'This account is not available.',
      });
    }

    if (!user.email_verified_at) {
      throw new ForbiddenException({
        code: 'EMAIL_NOT_VERIFIED',
        message: 'Verify your email before signing in.',
      });
    }

    const session = await this.sessions.create(user.id, metadata, this.env.SESSION_TTL_DAYS);

    await this.authEvents.record({
      userId: user.id,
      eventType: 'login_succeeded',
      email,
      ipHash: metadata.ipHash,
      userAgent: metadata.userAgent,
      metadata: { sessionId: session.sessionId },
    });

    return {
      user: mapUser(user),
      sessionToken: session.token,
      csrfToken: this.createCsrfToken(),
    };
  }

  async logout(token: string | undefined): Promise<void> {
    if (token) {
      await this.sessions.revokeByToken(token);
    }
  }

  async verifyEmail(token: string, request: Request): Promise<{ status: 'verified' }> {
    const metadata = requestMetadata(request);

    await this.rateLimit.enforce([`verify:ip:${metadata.ipHash}`], 20, 60 * 60);

    const userId = await this.database.withTransaction(async (client) => {
      const tokenResult = await client.query<{
        id: string;
        user_id: string;
        expires_at: Date;
        used_at: Date | null;
      }>(
        `
          SELECT id, user_id, expires_at, used_at
          FROM email_verification_tokens
          WHERE token_hash = $1
          FOR UPDATE
        `,
        [hashToken(token)],
      );
      const tokenRow = tokenResult.rows[0];

      if (!tokenRow || tokenRow.used_at || tokenRow.expires_at.getTime() <= Date.now()) {
        throw new BadRequestException({
          code: 'INVALID_TOKEN',
          message: 'This verification link is invalid or has expired.',
        });
      }

      await client.query('UPDATE email_verification_tokens SET used_at = now() WHERE id = $1', [
        tokenRow.id,
      ]);
      await client.query(
        `
          UPDATE users
          SET email_verified_at = COALESCE(email_verified_at, now()), updated_at = now()
          WHERE id = $1
        `,
        [tokenRow.user_id],
      );

      return tokenRow.user_id;
    });

    await this.authEvents.record({
      userId,
      eventType: 'email_verified',
      ipHash: metadata.ipHash,
      userAgent: metadata.userAgent,
    });

    return { status: 'verified' };
  }

  async requestRecovery(emailInput: string, request: Request): Promise<RecoveryResult> {
    const email = normalizeEmail(emailInput);
    const metadata = requestMetadata(request);

    await this.rateLimit.enforce(
      [`recovery:ip:${metadata.ipHash}`, `recovery:email:${hashValue(email)}`],
      this.env.AUTH_RECOVERY_RATE_LIMIT_MAX,
      60 * 60,
    );

    const result = await this.database.query<{ id: string }>(
      `
        SELECT id
        FROM users
        WHERE email_normalized = $1
          AND status = 'active'
          AND email_verified_at IS NOT NULL
        LIMIT 1
      `,
      [email],
    );
    const user = result.rows[0];
    let devResetToken: string | undefined;

    if (user) {
      const token = createOpaqueToken();
      devResetToken = token;

      await this.database.query(
        `
          INSERT INTO password_reset_tokens (user_id, token_hash, expires_at)
          VALUES ($1, $2, $3)
        `,
        [user.id, hashToken(token), addMinutes(new Date(), 30)],
      );

      await this.authEvents.record({
        userId: user.id,
        eventType: 'recovery_requested',
        email,
        ipHash: metadata.ipHash,
        userAgent: metadata.userAgent,
      });
    }

    return {
      response: {
        status: 'accepted',
        message: GENERIC_RECOVERY_MESSAGE,
        ...(this.env.AUTH_DEV_EXPOSE_TOKENS && devResetToken ? { devResetToken } : {}),
      },
      csrfToken: this.createCsrfToken(),
    };
  }

  async confirmRecovery(dto: RecoveryConfirmDto, request: Request): Promise<{ status: 'reset' }> {
    const metadata = requestMetadata(request);

    await this.rateLimit.enforce([`reset:ip:${metadata.ipHash}`], 10, 60 * 60);

    const passwordHash = await hashPassword(dto.password);

    const userId = await this.database.withTransaction(async (client) => {
      const tokenResult = await client.query<{
        id: string;
        user_id: string;
        expires_at: Date;
        used_at: Date | null;
      }>(
        `
          SELECT id, user_id, expires_at, used_at
          FROM password_reset_tokens
          WHERE token_hash = $1
          FOR UPDATE
        `,
        [hashToken(dto.token)],
      );
      const tokenRow = tokenResult.rows[0];

      if (!tokenRow || tokenRow.used_at || tokenRow.expires_at.getTime() <= Date.now()) {
        throw new BadRequestException({
          code: 'INVALID_TOKEN',
          message: 'This recovery link is invalid or has expired.',
        });
      }

      await client.query('UPDATE password_reset_tokens SET used_at = now() WHERE id = $1', [
        tokenRow.id,
      ]);
      await client.query('UPDATE users SET password_hash = $1, updated_at = now() WHERE id = $2', [
        passwordHash,
        tokenRow.user_id,
      ]);
      await client.query(
        'UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL',
        [tokenRow.user_id],
      );

      return tokenRow.user_id;
    });

    await this.authEvents.record({
      userId,
      eventType: 'password_reset',
      ipHash: metadata.ipHash,
      userAgent: metadata.userAgent,
    });

    return { status: 'reset' };
  }

  async updateProfile(userId: string, dto: UpdateProfileDto): Promise<PublicUser> {
    const displayName = dto.displayName?.trim();
    if (displayName !== undefined && displayName.length === 0) {
      throw new BadRequestException({
        code: 'INVALID_DISPLAY_NAME',
        message: 'Display name is required.',
      });
    }

    const preferences = dto.preferences ? sanitizePreferences(dto.preferences) : null;

    const result = await this.database.query<UserRow>(
      `
        UPDATE users
        SET
          display_name = COALESCE($1, display_name),
          locale = COALESCE($2, locale),
          preferences = CASE
            WHEN $3::jsonb IS NULL THEN preferences
            ELSE preferences || $3::jsonb
          END,
          updated_at = now()
        WHERE id = $4
        RETURNING *
      `,
      [
        displayName ?? null,
        dto.locale ?? null,
        preferences ? JSON.stringify(preferences) : null,
        userId,
      ],
    );
    const row = result.rows[0];

    if (!row) {
      throw new NotFoundException({ code: 'USER_NOT_FOUND', message: 'User not found.' });
    }

    return mapUser(row);
  }

  async listSessions(userId: string, currentSessionId: string): Promise<AuthSession[]> {
    return this.sessions.list(userId, currentSessionId);
  }

  async revokeSession(userId: string, sessionId: string): Promise<void> {
    const revoked = await this.sessions.revokeById(userId, sessionId);

    if (!revoked) {
      throw new NotFoundException({
        code: 'SESSION_NOT_FOUND',
        message: 'Session not found.',
      });
    }
  }
}

function sanitizePreferences(input: Record<string, unknown>): Record<string, unknown> {
  const entries = Object.entries(input);

  if (entries.length > 20) {
    throw new BadRequestException({
      code: 'INVALID_PREFERENCES',
      message: 'Too many preference keys.',
    });
  }

  const sanitized: Record<string, unknown> = {};

  for (const [key, value] of entries) {
    if (
      key.length === 0 ||
      key.length > 40 ||
      key === '__proto__' ||
      key === 'constructor' ||
      key === 'prototype'
    ) {
      throw new BadRequestException({
        code: 'INVALID_PREFERENCES',
        message: 'Preference keys must be 1-40 characters.',
      });
    }

    if (
      value !== null &&
      typeof value !== 'string' &&
      typeof value !== 'number' &&
      typeof value !== 'boolean'
    ) {
      throw new BadRequestException({
        code: 'INVALID_PREFERENCES',
        message: 'Preference values must be primitives.',
      });
    }

    if (typeof value === 'string' && value.length > 200) {
      throw new BadRequestException({
        code: 'INVALID_PREFERENCES',
        message: 'Preference values are too long.',
      });
    }

    if (typeof value === 'number' && !Number.isFinite(value)) {
      throw new BadRequestException({
        code: 'INVALID_PREFERENCES',
        message: 'Preference numbers must be finite.',
      });
    }

    sanitized[key] = value;
  }

  return sanitized;
}

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: string }).code === '23505'
  );
}
