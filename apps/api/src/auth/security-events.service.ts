import { createHash } from 'node:crypto';

import { BadRequestException, Inject, Injectable } from '@nestjs/common';

import type {
  ApiEnv,
  SecurityEvent,
  SecurityEventCategory,
  SecurityEventList,
} from '@kuroha/contracts';

import {
  resolveCursorSecrets,
  signCursorPayload,
  verifyCursorSignature,
} from '../common/cursor-signature';
import { API_ENV } from '../config/config.module';
import { DatabaseService } from '../database/database.service';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;
const CURSOR_VERSION = 'v1';
const FINGERPRINT_PATTERN = /^[A-Za-z0-9_-]{22}$/;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CATEGORY_ACTIONS: Record<Exclude<SecurityEventCategory, 'all'>, string[]> = {
  'sign-in': ['auth.signed_in', 'auth.sign_in_failed'],
  session: ['auth.session_ended'],
  password: ['auth.password_changed', 'auth.password_reset'],
  email: ['auth.email_verified'],
  mfa: ['auth.mfa_enrolment_started', 'auth.mfa_enabled', 'auth.mfa_disabled'],
  passkey: ['auth.passkey_added', 'auth.passkey_removed'],
  'step-up': ['auth.step_up', 'auth.step_up_revoked'],
};

type SecurityEventRow = {
  id: string;
  action: string;
  metadata_redacted: Record<string, unknown> | null;
  created_at: Date;
};

type SecurityEventCursor = {
  createdAt: Date;
  id: string;
  fingerprint: string;
};

export type SecurityEventPageOptions = {
  limit?: number;
  cursor?: string;
  category?: SecurityEventCategory;
  from?: string;
  to?: string;
};

function filterFingerprint(
  userId: string,
  actions: string[] | null,
  from: Date | null,
  to: Date | null,
): string {
  return createHash('sha256')
    .update(
      JSON.stringify([userId, actions, from?.toISOString() ?? null, to?.toISOString() ?? null]),
    )
    .digest('base64url')
    .slice(0, 22);
}

function encodeCursor(row: SecurityEventRow, fingerprint: string, secrets: string[]): string {
  const payload = `${CURSOR_VERSION}|${row.created_at.toISOString()}|${row.id}|${fingerprint}`;
  const signature = signCursorPayload(payload, secrets[0]!);
  return Buffer.from(`${payload}|${signature}`, 'utf8').toString('base64url');
}

function decodeCursor(token: string, secrets: string[]): SecurityEventCursor {
  const decoded = Buffer.from(token, 'base64url').toString('utf8');
  const [version, timestamp, id, fingerprint, signature, ...rest] = decoded.split('|');

  if (
    version !== CURSOR_VERSION ||
    !timestamp ||
    !id ||
    !fingerprint ||
    !signature ||
    rest.length > 0 ||
    !FINGERPRINT_PATTERN.test(fingerprint)
  ) {
    throw invalidCursor();
  }

  if (!verifyCursorSignature([version, timestamp, id, fingerprint].join('|'), signature, secrets)) {
    throw invalidCursor();
  }

  const createdAt = new Date(timestamp);

  if (Number.isNaN(createdAt.getTime()) || !UUID_PATTERN.test(id)) {
    throw invalidCursor();
  }

  return { createdAt, id, fingerprint };
}

function invalidCursor(): BadRequestException {
  return new BadRequestException({
    code: 'SECURITY_EVENT_CURSOR_INVALID',
    message: 'The security event cursor is not valid.',
  });
}

function cursorMismatch(): BadRequestException {
  return new BadRequestException({
    code: 'SECURITY_EVENT_CURSOR_MISMATCH',
    message: 'The security event cursor does not match the current filters.',
  });
}

@Injectable()
export class SecurityEventsService {
  constructor(
    @Inject(DatabaseService) private readonly database: DatabaseService,
    @Inject(API_ENV) private readonly env: ApiEnv,
  ) {}

  async listForUser(
    userId: string,
    options: SecurityEventPageOptions = {},
  ): Promise<SecurityEventList> {
    const limit = Math.min(Math.max(Math.trunc(options.limit ?? DEFAULT_LIMIT), 1), MAX_LIMIT);
    const secrets = resolveCursorSecrets(this.env);
    const cursor = options.cursor ? decodeCursor(options.cursor, secrets) : null;
    const category = options.category ?? 'all';
    const actions = category === 'all' ? null : CATEGORY_ACTIONS[category];
    const from = options.from ? new Date(options.from) : null;
    const to = options.to ? new Date(options.to) : null;

    if (from && to && from.getTime() >= to.getTime()) {
      throw new BadRequestException({
        code: 'SECURITY_EVENT_RANGE_INVALID',
        message: 'The security event date range is not valid.',
      });
    }

    const fingerprint = filterFingerprint(userId, actions, from, to);

    if (cursor && cursor.fingerprint !== fingerprint) {
      throw cursorMismatch();
    }

    const parameters: unknown[] = [userId, limit + 1, actions, from, to];
    let cursorFilter = '';

    if (cursor) {
      parameters.push(cursor.createdAt, cursor.id);
      cursorFilter = 'and (created_at, id) < ($6::timestamptz, $7::uuid)';
    }

    const [result, countResult] = await Promise.all([
      this.database.query<SecurityEventRow>(
        `select id, action, metadata_redacted, created_at
           from audit_events
          where actor_user_id = $1
            and action like 'auth.%'
            and ($3::text[] is null or action = any($3))
            and ($4::timestamptz is null or created_at >= $4::timestamptz)
            and ($5::timestamptz is null or created_at < $5::timestamptz)
          ${cursorFilter}
          order by created_at desc, id desc
          limit $2`,
        parameters,
      ),
      this.database.query<{ count: string }>(
        `select count(*)::text as count
           from audit_events
          where actor_user_id = $1
            and action like 'auth.%'
            and ($2::text[] is null or action = any($2))
            and ($3::timestamptz is null or created_at >= $3::timestamptz)
            and ($4::timestamptz is null or created_at < $4::timestamptz)`,
        [userId, actions, from, to],
      ),
    ]);

    const hasMore = result.rows.length > limit;
    const rows = result.rows.slice(0, limit);
    const lastRow = rows.at(-1);

    return {
      events: rows.map<SecurityEvent>((row) => ({
        id: row.id,
        action: row.action,
        metadataRedacted: row.metadata_redacted ?? {},
        createdAt: row.created_at.toISOString(),
      })),
      nextCursor: hasMore && lastRow ? encodeCursor(lastRow, fingerprint, secrets) : null,
      total: Number(countResult.rows[0]?.count ?? 0),
    };
  }
}
