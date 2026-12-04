import { Inject, Injectable } from '@nestjs/common';

import { DatabaseService } from '../database/database.service';
import { hashValue, normalizeEmail } from './auth.utils';

export type AuthEventInput = {
  userId?: string | null;
  eventType: string;
  email?: string;
  ipHash?: string;
  userAgent?: string | null;
  metadata?: Record<string, unknown>;
};

@Injectable()
export class AuthEventService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async record(input: AuthEventInput): Promise<void> {
    await this.database.query(
      `
        INSERT INTO auth_events (user_id, event_type, email_hash, ip_hash, user_agent, metadata)
        VALUES ($1, $2, $3, $4, $5, $6::jsonb)
      `,
      [
        input.userId ?? null,
        input.eventType,
        input.email ? hashValue(normalizeEmail(input.email)) : null,
        input.ipHash ?? null,
        input.userAgent ?? null,
        JSON.stringify(input.metadata ?? {}),
      ],
    );
  }
}
