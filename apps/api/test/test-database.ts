import type { INestApplicationContext } from '@nestjs/common';
import { Client } from 'pg';

import { DatabaseService } from '../src/database/database.service';
import { RequestContextService } from '../src/database/request-context.service';

/**
 * Test-only database handle.
 *
 * The application under test connects as the non-owner runtime role so RLS is
 * enforced for every API request. Fixtures and direct assertions still need to
 * read and truncate rows without a request context, so this wrapper runs those
 * explicit calls in the trusted system context. It does not change how the
 * application itself scopes queries.
 */
export function trustedTestDatabase(app: INestApplicationContext): DatabaseService {
  const database = app.get(DatabaseService);
  const requestContext = app.get(RequestContextService);

  return new Proxy(database, {
    get(target, property, receiver) {
      if (property === 'query') {
        return (text: string, values?: unknown[]) =>
          requestContext.run({ system: true }, () => target.query(text, values));
      }
      if (property === 'withTransaction') {
        return (callback: Parameters<DatabaseService['withTransaction']>[0]) =>
          requestContext.run({ system: true }, () => target.withTransaction(callback));
      }
      return Reflect.get(target, property, receiver);
    },
  });
}

/**
 * Owner access for test-only schema operations (for example disabling the audit
 * append-only trigger to simulate tampering). Application requests never use
 * this connection.
 */
export async function ownerQuery<T extends Record<string, unknown> = Record<string, unknown>>(
  text: string,
  values?: unknown[],
): Promise<{ rowCount: number | null; rows: T[] }> {
  const connectionString = process.env.MIGRATION_DATABASE_URL;
  if (!connectionString) {
    throw new Error('MIGRATION_DATABASE_URL is required for owner test queries.');
  }
  const client = new Client({ connectionString });
  await client.connect();
  try {
    return await client.query<T>(text, values);
  } finally {
    await client.end();
  }
}
