import { Inject, Injectable } from '@nestjs/common';

import type { SecurityEvent, SecurityEventList } from '@kuroha/contracts';

import { DatabaseService } from '../database/database.service';

const DEFAULT_LIMIT = 25;
const MAX_LIMIT = 100;

@Injectable()
export class SecurityEventsService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async listForUser(userId: string, limit = DEFAULT_LIMIT): Promise<SecurityEventList> {
    const cappedLimit = Math.min(Math.max(Math.trunc(limit) || DEFAULT_LIMIT, 1), MAX_LIMIT);
    const result = await this.database.query<{
      id: string;
      action: string;
      metadata_redacted: Record<string, unknown> | null;
      created_at: Date;
    }>(
      `select id, action, metadata_redacted, created_at
         from audit_events
        where actor_user_id = $1 and action like 'auth.%'
        order by created_at desc, id desc
        limit $2`,
      [userId, cappedLimit],
    );

    return {
      events: result.rows.map<SecurityEvent>((row) => ({
        id: row.id,
        action: row.action,
        metadataRedacted: row.metadata_redacted ?? {},
        createdAt: row.created_at.toISOString(),
      })),
    };
  }
}
