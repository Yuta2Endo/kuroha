import { Inject, Injectable } from '@nestjs/common';
import type { PoolClient } from 'pg';

import { DatabaseService } from '../database/database.service';

export type AuditEventInput = {
  actorUserId: string | null;
  wikiId: string | null;
  action: string;
  targetType: string;
  targetId: string | null;
  reason?: string | null;
  metadataRedacted?: Record<string, unknown>;
};

@Injectable()
export class AuditService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async record(input: AuditEventInput, client?: PoolClient): Promise<void> {
    const sql = `insert into audit_events
        (actor_user_id, wiki_id, action, target_type, target_id, reason, metadata_redacted)
       values ($1, $2, $3, $4, $5, $6, $7)`;
    const values = [
      input.actorUserId,
      input.wikiId,
      input.action,
      input.targetType,
      input.targetId,
      input.reason ?? null,
      JSON.stringify(input.metadataRedacted ?? {}),
    ];

    if (client) {
      await client.query(sql, values);
    } else {
      await this.database.query(sql, values);
    }
  }

  async listForWiki(
    wikiId: string,
    limit = 50,
  ): Promise<
    Array<{
      id: string;
      actorUserId: string | null;
      action: string;
      targetType: string;
      targetId: string | null;
      reason: string | null;
      metadataRedacted: Record<string, unknown>;
      createdAt: string;
    }>
  > {
    const result = await this.database.query<{
      id: string;
      actor_user_id: string | null;
      action: string;
      target_type: string;
      target_id: string | null;
      reason: string | null;
      metadata_redacted: Record<string, unknown>;
      created_at: Date;
    }>(
      `select id, actor_user_id, action, target_type, target_id, reason,
              metadata_redacted, created_at
         from audit_events
        where wiki_id = $1
        order by created_at desc
        limit $2`,
      [wikiId, Math.min(Math.max(limit, 1), 200)],
    );

    return result.rows.map((row) => ({
      id: row.id,
      actorUserId: row.actor_user_id,
      action: row.action,
      targetType: row.target_type,
      targetId: row.target_id,
      reason: row.reason,
      metadataRedacted: row.metadata_redacted,
      createdAt: row.created_at.toISOString(),
    }));
  }
}
