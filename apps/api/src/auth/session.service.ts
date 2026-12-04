import { Inject, Injectable } from '@nestjs/common';

import type { AuthSession, PublicUser } from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';
import { addDays, createOpaqueToken, hashToken, type requestMetadata } from './auth.utils';

export type UserRow = {
  id: string;
  email_normalized: string;
  email_display: string;
  display_name: string;
  password_hash: string;
  status: 'active' | 'suspended' | 'deleted';
  locale: string;
  preferences: Record<string, unknown>;
  email_verified_at: Date | null;
  created_at: Date;
  updated_at: Date;
};

type SessionRow = {
  id: string;
  user_id: string;
  last_seen_at: Date;
  expires_at: Date;
};

export type ResolvedSession = {
  sessionId: string;
  sessionToken: string;
  user: PublicUser;
};

@Injectable()
export class SessionService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async create(
    userId: string,
    metadata: ReturnType<typeof requestMetadata>,
    ttlDays: number,
  ): Promise<{ sessionId: string; token: string; expiresAt: Date }> {
    const token = createOpaqueToken();
    const expiresAt = addDays(new Date(), ttlDays);

    const result = await this.database.query<{ id: string }>(
      `
        INSERT INTO sessions (user_id, token_hash, user_agent, ip_hash, expires_at)
        VALUES ($1, $2, $3, $4, $5)
        RETURNING id
      `,
      [userId, hashToken(token), metadata.userAgent, metadata.ipHash, expiresAt],
    );

    const sessionId = result.rows[0]?.id;

    if (!sessionId) {
      throw new Error('Session insert did not return an id.');
    }

    return { sessionId, token, expiresAt };
  }

  async resolve(token: string): Promise<ResolvedSession | null> {
    const result = await this.database.query<UserRow & { session_id: string; last_seen_at: Date }>(
      `
        SELECT
          s.id AS session_id,
          s.last_seen_at,
          u.*
        FROM sessions s
        INNER JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = $1
          AND s.revoked_at IS NULL
          AND s.expires_at > now()
          AND u.status = 'active'
        LIMIT 1
      `,
      [hashToken(token)],
    );

    const row = result.rows[0];

    if (!row) {
      return null;
    }

    if (Date.now() - row.last_seen_at.getTime() > 5 * 60 * 1000) {
      await this.database.query('UPDATE sessions SET last_seen_at = now() WHERE id = $1', [
        row.session_id,
      ]);
    }

    return {
      sessionId: row.session_id,
      sessionToken: token,
      user: mapUser(row),
    };
  }

  async list(userId: string, currentSessionId: string): Promise<AuthSession[]> {
    const result = await this.database.query<{
      id: string;
      created_at: Date;
      last_seen_at: Date;
      expires_at: Date;
      user_agent: string | null;
    }>(
      `
        SELECT id, created_at, last_seen_at, expires_at, user_agent
        FROM sessions
        WHERE user_id = $1
          AND revoked_at IS NULL
          AND expires_at > now()
        ORDER BY last_seen_at DESC
      `,
      [userId],
    );

    return result.rows.map((row) => ({
      id: row.id,
      createdAt: row.created_at.toISOString(),
      lastSeenAt: row.last_seen_at.toISOString(),
      expiresAt: row.expires_at.toISOString(),
      userAgent: row.user_agent,
      current: row.id === currentSessionId,
    }));
  }

  async revokeByToken(token: string): Promise<void> {
    await this.database.query(
      'UPDATE sessions SET revoked_at = now() WHERE token_hash = $1 AND revoked_at IS NULL',
      [hashToken(token)],
    );
  }

  async revokeAll(userId: string): Promise<void> {
    await this.database.query(
      'UPDATE sessions SET revoked_at = now() WHERE user_id = $1 AND revoked_at IS NULL',
      [userId],
    );
  }

  async revokeById(userId: string, sessionId: string): Promise<boolean> {
    const result = await this.database.query(
      `
        UPDATE sessions
        SET revoked_at = now()
        WHERE id = $1 AND user_id = $2 AND revoked_at IS NULL
      `,
      [sessionId, userId],
    );

    return (result.rowCount ?? 0) > 0;
  }

  async findSession(id: string): Promise<SessionRow | null> {
    const result = await this.database.query<SessionRow>(
      'SELECT id, user_id, last_seen_at, expires_at FROM sessions WHERE id = $1',
      [id],
    );

    return result.rows[0] ?? null;
  }
}

export function mapUser(row: UserRow): PublicUser {
  return {
    id: row.id,
    email: row.email_display,
    displayName: row.display_name,
    locale: row.locale,
    preferences: row.preferences,
    emailVerified: row.email_verified_at !== null,
    createdAt: row.created_at.toISOString(),
  };
}
