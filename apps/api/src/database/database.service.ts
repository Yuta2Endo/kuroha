import { Inject, Injectable, type OnModuleDestroy } from '@nestjs/common';
import { Pool, type PoolClient, type QueryResult, type QueryResultRow } from 'pg';

import type { ApiEnv } from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';
import { RequestContextService, type DatabaseRequestContext } from './request-context.service';

@Injectable()
export class DatabaseService implements OnModuleDestroy {
  private readonly pool: Pool;

  constructor(
    @Inject(API_ENV) env: ApiEnv,
    @Inject(RequestContextService) private readonly requestContext: RequestContextService,
  ) {
    this.pool = new Pool({
      connectionString: env.DATABASE_URL,
      max: 10,
      idleTimeoutMillis: 30_000,
      connectionTimeoutMillis: 5_000,
    });
  }

  async query<T extends QueryResultRow = QueryResultRow>(
    text: string,
    values: unknown[] = [],
  ): Promise<QueryResult<T>> {
    const context = this.requestContext.get();

    // Without a tenant context, keep the existing single-statement path. A
    // non-owner runtime role then relies on the policies failing closed.
    if (!context) {
      return this.pool.query<T>(text, values);
    }

    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');
      await this.applyContext(client, context);
      const result = await client.query<T>(text, values);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async withTransaction<T>(callback: (client: PoolClient) => Promise<T>): Promise<T> {
    const client = await this.pool.connect();

    try {
      await client.query('BEGIN');
      const context = this.requestContext.get();
      if (context) {
        await this.applyContext(client, context);
      }
      const result = await callback(client);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async onModuleDestroy(): Promise<void> {
    await this.pool.end();
  }

  private async applyContext(client: PoolClient, context: DatabaseRequestContext): Promise<void> {
    await client.query(
      `select set_config('app.user_id', $1, true),
              set_config('app.wiki_id', $2, true),
              set_config('app.platform', $3, true),
              set_config('app.system', $4, true),
              set_config('app.public', $5, true)`,
      [
        context.userId ?? '',
        context.wikiId ?? '',
        context.platform ? 'on' : 'off',
        context.system ? 'on' : 'off',
        context.public ? 'on' : 'off',
      ],
    );
  }
}
