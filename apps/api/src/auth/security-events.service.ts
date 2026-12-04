import { BadRequestException, Inject, Injectable } from '@nestjs/common';

import type { SecurityEvent, SecurityEventCategory, SecurityEventList } from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const CATEGORY_ACTIONS: Record<Exclude<SecurityEventCategory, 'all'>, string[]> = {
  'sign-in': ['auth.signed_in'],
  session: ['auth.session_ended'],
  password: ['auth.password_changed', 'auth.password_reset'],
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
};

export type SecurityEventPageOptions = {
  limit?: number;
  cursor?: string;
  category?: SecurityEventCategory;
  from?: string;
  to?: string;
};

function encodeCursor(row: SecurityEventRow): string {
  return Buffer.from(`${row.created_at.toISOString()}|${row.id}`, 'utf8').toString('base64url');
}

function decodeCursor(token: string): SecurityEventCursor {
  const decoded = Buffer.from(token, 'base64url').toString('utf8');
  const separator = decoded.indexOf('|');

  if (separator <= 0) {
    throw invalidCursor();
  }

  const createdAt = new Date(decoded.slice(0, separator));
  const id = decoded.slice(separator + 1);

  if (Number.isNaN(createdAt.getTime()) || !UUID_PATTERN.test(id)) {
    throw invalidCursor();
  }

  return { createdAt, id };
}

function invalidCursor(): BadRequestException {
  return new BadRequestException({
    code: 'SECURITY_EVENT_CURSOR_INVALID',
    message: 'The security event cursor is not valid.',
  });
}

@Injectable()
export class SecurityEventsService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async listForUser(
    userId: string,
    options: SecurityEventPageOptions = {},
  ): Promise<SecurityEventList> {
    const limit = Math.min(Math.max(Math.trunc(options.limit ?? DEFAULT_LIMIT), 1), MAX_LIMIT);
    const cursor = options.cursor ? decodeCursor(options.cursor) : null;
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

    const parameters: unknown[] = [userId, limit + 1, actions, from, to];
    let cursorFilter = '';

    if (cursor) {
      parameters.push(cursor.createdAt, cursor.id);
      cursorFilter = 'and (created_at, id) < ($6::timestamptz, $7::uuid)';
    }

    const result = await this.database.query<SecurityEventRow>(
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
    );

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
      nextCursor: hasMore && lastRow ? encodeCursor(lastRow) : null,
    };
  }
}
