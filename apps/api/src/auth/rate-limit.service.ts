import { HttpException, HttpStatus, Inject, Injectable } from '@nestjs/common';

import { DatabaseService } from '../database/database.service';

@Injectable()
export class RateLimitService {
  constructor(@Inject(DatabaseService) private readonly database: DatabaseService) {}

  async consume(keys: string[], limit: number, windowSeconds: number): Promise<boolean> {
    for (const key of keys) {
      const allowed = await this.consumeOne(key, limit, windowSeconds);
      if (!allowed) {
        return false;
      }
    }

    return true;
  }

  async enforce(keys: string[], limit: number, windowSeconds: number): Promise<void> {
    if (!(await this.consume(keys, limit, windowSeconds))) {
      throw new HttpException(
        {
          code: 'RATE_LIMITED',
          message: 'Too many requests. Try again later.',
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private async consumeOne(key: string, limit: number, windowSeconds: number): Promise<boolean> {
    const result = await this.database.query<{ count: number }>(
      `
        INSERT INTO auth_rate_limits (rate_key, window_start, count)
        VALUES ($1, now(), 1)
        ON CONFLICT (rate_key) DO UPDATE SET
          count = CASE
            WHEN auth_rate_limits.window_start <= now() - make_interval(secs => $2::int)
              THEN 1
            ELSE auth_rate_limits.count + 1
          END,
          window_start = CASE
            WHEN auth_rate_limits.window_start <= now() - make_interval(secs => $2::int)
              THEN now()
            ELSE auth_rate_limits.window_start
          END
        RETURNING count
      `,
      [key, windowSeconds],
    );

    return (result.rows[0]?.count ?? limit + 1) <= limit;
  }
}
