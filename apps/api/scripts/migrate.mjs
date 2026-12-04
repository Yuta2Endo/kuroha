import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';

import { Client } from 'pg';

try {
  process.loadEnvFile(path.join(process.cwd(), '.env'));
} catch {
  // Environment variables may be supplied by the shell or CI.
}

const databaseUrl = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('MIGRATION_DATABASE_URL or DATABASE_URL is required to run migrations.');
  process.exit(1);
}

const migrationsDirectory = path.join(process.cwd(), 'db', 'migrations');
const client = new Client({ connectionString: databaseUrl });

await client.connect();

try {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version text PRIMARY KEY,
      applied_at timestamptz NOT NULL DEFAULT now()
    )
  `);

  const entries = await readdir(migrationsDirectory);
  const migrations = entries.filter((entry) => entry.endsWith('.sql')).sort();

  for (const migration of migrations) {
    const applied = await client.query('SELECT 1 FROM schema_migrations WHERE version = $1', [
      migration,
    ]);

    if ((applied.rowCount ?? 0) > 0) {
      console.log(`skip ${migration}`);
      continue;
    }

    const sql = await readFile(path.join(migrationsDirectory, migration), 'utf8');

    await client.query('BEGIN');
    try {
      await client.query(sql);
      await client.query('INSERT INTO schema_migrations (version) VALUES ($1)', [migration]);
      await client.query('COMMIT');
      console.log(`apply ${migration}`);
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    }
  }
} finally {
  await client.end();
}
