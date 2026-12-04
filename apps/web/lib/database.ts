import 'server-only';

import { Pool } from 'pg';

const databaseUrl = process.env.DATABASE_URL;
if (!databaseUrl) {
  throw new Error('DATABASE_URL is required for authentication.');
}

/**
 * Shared server-side database pool.
 *
 * Better Auth and the local audit writer must use the same bounded pool so a
 * burst of authentication traffic cannot silently open extra connection
 * pools. The pool connects as the non-owner runtime role.
 */
export const pool = new Pool({ connectionString: databaseUrl, max: 10 });
