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

const days = Number(process.env.FEEDBACK_RETENTION_DAYS ?? 180);
if (!Number.isInteger(days) || days < 1) {
  console.error('FEEDBACK_RETENTION_DAYS must be a positive integer.');
  process.exit(1);
}
if (days < 30 && process.env.FEEDBACK_RETENTION_FORCE !== '1') {
  console.error(
    'Refusing a retention period under 30 days. Set FEEDBACK_RETENTION_FORCE=1 to override.',
  );
  process.exit(1);
}

const pool = new Pool({ connectionString: databaseUrl, max: 1 });
const cutoff = new Date(Date.now() - days * 24 * 60 * 60 * 1000);

try {
  const result = await pool.query(
    `delete from beta_feedback
      where status in ('resolved', 'dismissed')
        and updated_at < $1
      returning id`,
    [cutoff.toISOString()],
  );
  const remaining = await pool.query(
    `select status, count(*)::int as count
       from beta_feedback
      group by status
      order by status`,
  );
  console.log(
    JSON.stringify({
      event: 'feedback.pruned',
      deleted: result.rowCount ?? 0,
      retentionDays: days,
      cutoff: cutoff.toISOString(),
      remaining: Object.fromEntries(remaining.rows.map((row) => [row.status, row.count])),
      completedAt: new Date().toISOString(),
    }),
  );
} catch (error) {
  console.error(error instanceof Error ? error.message : String(error));
  process.exitCode = 1;
} finally {
  await pool.end();
}
