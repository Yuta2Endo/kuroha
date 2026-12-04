import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import path from 'node:path';

try {
  process.loadEnvFile(path.join(process.cwd(), '.env'));
} catch {
  // Environment variables may be supplied by the shell.
}

const databaseUrl =
  process.env.BACKUP_DATABASE_URL ?? process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('DATABASE_URL or BACKUP_DATABASE_URL is required.');
  process.exit(1);
}

const parsed = new URL(databaseUrl);
const database = parsed.pathname.replace(/^\//, '');
const user = decodeURIComponent(parsed.username);
const password = decodeURIComponent(parsed.password);
const container = process.env.PG_DOCKER_CONTAINER;
const outputDirectory = path.resolve(process.env.BACKUP_DIR ?? 'var/backups');
const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
const outputFile = path.join(outputDirectory, `${database}-${timestamp}.dump`);

mkdirSync(outputDirectory, { recursive: true });

const dumpArguments = ['--format=custom', '--no-owner', '--no-privileges', '--compress=9'];

if (container) {
  const buffer = execFileSync(
    'docker',
    [
      'exec',
      '-e',
      `PGPASSWORD=${password}`,
      container,
      'pg_dump',
      '-U',
      user,
      '-d',
      database,
      ...dumpArguments,
    ],
    { maxBuffer: 1024 * 1024 * 1024 },
  );
  writeFileSync(outputFile, buffer);
} else {
  const pgDump = process.env.PG_DUMP ?? 'pg_dump';
  execFileSync(pgDump, ['--dbname', databaseUrl, ...dumpArguments, '--file', outputFile], {
    stdio: 'inherit',
  });
}

const bytes = statSync(outputFile).size;
if (bytes === 0) {
  console.error('Backup file is empty.');
  process.exit(1);
}

const retentionDays = Number.parseInt(process.env.BACKUP_RETENTION_DAYS ?? '30', 10);
let pruned = 0;

if (Number.isFinite(retentionDays) && retentionDays > 0) {
  const cutoff = Date.now() - retentionDays * 24 * 60 * 60 * 1000;
  for (const entry of readdirSync(outputDirectory)) {
    if (!entry.startsWith(`${database}-`) || !entry.endsWith('.dump')) continue;
    const candidate = path.join(outputDirectory, entry);
    if (candidate === outputFile) continue;
    if (statSync(candidate).mtimeMs >= cutoff) continue;
    unlinkSync(candidate);
    pruned += 1;
  }
}

console.log(
  JSON.stringify({
    event: 'backup.completed',
    database,
    file: outputFile,
    bytes,
    method: container ? 'docker' : 'local',
    retentionDays: retentionDays > 0 ? retentionDays : null,
    pruned,
    createdAt: new Date().toISOString(),
  }),
);
