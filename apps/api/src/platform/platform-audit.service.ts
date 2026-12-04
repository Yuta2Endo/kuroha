import { BadRequestException, Inject, Injectable } from '@nestjs/common';

import type {
  PlatformAuditActions,
  PlatformAuditEvent,
  PlatformAuditList,
  PlatformAuditVerification,
} from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';

export type PlatformAuditFilters = {
  action?: string;
  actorUserId?: string;
  wikiId?: string;
  targetType?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
};

type AuditRow = {
  id: string;
  chain_sequence: string | null;
  actor_user_id: string | null;
  actor_email: string | null;
  actor_name: string | null;
  wiki_id: string | null;
  wiki_slug: string | null;
  action: string;
  target_type: string;
  target_id: string | null;
  reason: string | null;
  metadata_redacted: Record<string, unknown>;
  prev_hash: string | null;
  event_hash: string | null;
  created_at: Date;
};

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

@Injectable()
export class PlatformAuditService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async list(filters: PlatformAuditFilters): Promise<PlatformAuditList> {
    const clauses: string[] = [];
    const values: unknown[] = [];
    const parameter = (value: unknown): string => {
      values.push(value);
      return `$${values.length}`;
    };

    if (filters.action) {
      clauses.push(`a.action = ${parameter(filters.action)}`);
    }
    if (filters.actorUserId) {
      if (!UUID_PATTERN.test(filters.actorUserId)) {
        throw new BadRequestException({
          code: 'AUDIT_FILTER_INVALID',
          message: 'The actor filter must be a user identifier.',
        });
      }
      clauses.push(`a.actor_user_id = ${parameter(filters.actorUserId)}::uuid`);
    }
    if (filters.wikiId) {
      if (!UUID_PATTERN.test(filters.wikiId)) {
        throw new BadRequestException({
          code: 'AUDIT_FILTER_INVALID',
          message: 'The tenant filter must be a wiki identifier.',
        });
      }
      clauses.push(`a.wiki_id = ${parameter(filters.wikiId)}::uuid`);
    }
    if (filters.targetType) {
      clauses.push(`a.target_type = ${parameter(filters.targetType)}`);
    }
    if (filters.from) {
      const from = this.parseDate(filters.from);
      clauses.push(`a.created_at >= ${parameter(from)}`);
    }
    if (filters.to) {
      const to = this.parseDate(filters.to);
      clauses.push(`a.created_at <= ${parameter(to)}`);
    }
    if (filters.cursor) {
      const cursor = this.decodeCursor(filters.cursor);
      clauses.push(
        `(a.created_at, a.id) < (${parameter(cursor.createdAt)}::timestamptz, ${parameter(
          cursor.id,
        )}::uuid)`,
      );
    }

    const requestedLimit = filters.limit ?? 50;
    if (!Number.isFinite(requestedLimit)) {
      throw new BadRequestException({
        code: 'AUDIT_FILTER_INVALID',
        message: 'The audit limit must be a number.',
      });
    }
    const limit = Math.min(Math.max(Math.trunc(requestedLimit), 1), 200);
    const limitParameter = parameter(limit + 1);
    const result = await this.database.query<AuditRow>(
      `select a.id, a.chain_sequence, a.actor_user_id, u.email as actor_email,
              u.name as actor_name, a.wiki_id, w.slug as wiki_slug, a.action,
              a.target_type, a.target_id, a.reason, a.metadata_redacted,
              a.prev_hash, a.event_hash, a.created_at
         from audit_events a
         left join "user" u on u.id = a.actor_user_id
         left join wikis w on w.id = a.wiki_id
        where ${clauses.length > 0 ? clauses.join(' and ') : 'true'}
        order by a.created_at desc, a.id desc
        limit ${limitParameter}`,
      values,
    );

    const hasMore = result.rows.length > limit;
    const rows = hasMore ? result.rows.slice(0, limit) : result.rows;
    const last = rows[rows.length - 1];
    return {
      events: rows.map((row) => this.map(row)),
      nextCursor:
        hasMore && last
          ? Buffer.from(`${last.created_at.toISOString()}|${last.id}`, 'utf8').toString('base64url')
          : null,
    };
  }

  async actions(): Promise<PlatformAuditActions> {
    const result = await this.database.query<{ action: string; count: string }>(
      `select action, count(*)::text as count
         from audit_events
        group by action
        order by count(*) desc, action asc
        limit 200`,
    );
    return {
      actions: result.rows.map((row) => ({ action: row.action, count: Number(row.count) })),
    };
  }

  async verify(): Promise<PlatformAuditVerification> {
    const result = await this.database.query<{
      valid: boolean;
      events: string;
      broken_at_sequence: string | null;
      last_hash: string;
    }>(`select valid, events, broken_at_sequence, last_hash from audit_verify_chain()`);
    const row = result.rows[0];
    if (!row) {
      throw new Error('Audit verification returned no row.');
    }
    return {
      valid: row.valid,
      events: Number(row.events),
      brokenAtSequence: row.broken_at_sequence === null ? null : Number(row.broken_at_sequence),
      lastHash: row.last_hash,
      verifiedAt: new Date().toISOString(),
    };
  }

  private map(row: AuditRow): PlatformAuditEvent {
    return {
      id: row.id,
      sequence: row.chain_sequence === null ? null : Number(row.chain_sequence),
      actorUserId: row.actor_user_id,
      actorEmail: row.actor_email,
      actorName: row.actor_name,
      wikiId: row.wiki_id,
      wikiSlug: row.wiki_slug,
      action: row.action,
      targetType: row.target_type,
      targetId: row.target_id,
      reason: row.reason,
      metadataRedacted: row.metadata_redacted,
      prevHash: row.prev_hash,
      eventHash: row.event_hash,
      createdAt: row.created_at.toISOString(),
    };
  }

  private parseDate(value: string): Date {
    const date = new Date(value);
    if (Number.isNaN(date.getTime())) {
      throw new BadRequestException({
        code: 'AUDIT_FILTER_INVALID',
        message: 'Audit date filters must be valid ISO timestamps.',
      });
    }
    return date;
  }

  private decodeCursor(value: string): { createdAt: string; id: string } {
    try {
      const decoded = Buffer.from(value, 'base64url').toString('utf8');
      const separator = decoded.indexOf('|');
      if (separator <= 0) {
        throw new Error('missing separator');
      }
      const createdAt = decoded.slice(0, separator);
      const id = decoded.slice(separator + 1);
      this.parseDate(createdAt);
      if (!UUID_PATTERN.test(id)) {
        throw new Error('invalid identifier');
      }
      return { createdAt, id };
    } catch {
      throw new BadRequestException({
        code: 'AUDIT_CURSOR_INVALID',
        message: 'The audit cursor is invalid.',
      });
    }
  }
}
