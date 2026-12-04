import { Pool } from 'pg';

try {
  process.loadEnvFile();
} catch {
  // Environment variables may be supplied by the shell.
}

const databaseUrl = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('MIGRATION_DATABASE_URL or DATABASE_URL is required.');
  process.exit(1);
}

const pool = new Pool({ connectionString: databaseUrl, max: 1 });

try {
  const result = await pool.query(
    `select valid, events, broken_at_sequence, last_hash from audit_verify_chain()`,
  );
  const row = result.rows[0];
  const evidence = {
    event: 'audit.chain_verified',
    valid: row?.valid === true,
    events: Number(row?.events ?? 0),
    brokenAtSequence: row?.broken_at_sequence ?? null,
    checkedAt: new Date().toISOString(),
  };
  console.log(JSON.stringify(evidence));
  if (!evidence.valid) {
    process.exitCode = 1;
  }
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await pool.end();
}
