import { Inject, Injectable } from '@nestjs/common';

import { DatabaseService } from '../database/database.service';

/**
 * Checks the shared better-auth session row. Sign-out and session revocation
 * delete or expire this row, so a cached API session stops working on the next
 * request instead of lasting for the cache TTL.
 */
@Injectable()
export class SessionRevocationService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async isActive(sessionId: string): Promise<boolean> {
    const result = await this.database.query(
      `select 1 from "session" where id = $1 and "expiresAt" > now()`,
      [sessionId],
    );
    return (result.rowCount ?? 0) > 0;
  }
}
