import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

try {
  process.loadEnvFile();
} catch {
  // Environment variables may be supplied by the shell.
}

const fileIndex = process.argv.indexOf('--file');
const backupFile = fileIndex >= 0 ? process.argv[fileIndex + 1] : process.env.BACKUP_FILE;
const targetUrl = process.env.RESTORE_DATABASE_URL;

if (!backupFile) {
  console.error('Usage: pnpm db:restore --file <backup.dump>');
  process.exit(1);
}
if (!targetUrl) {
  console.error('RESTORE_DATABASE_URL is required.');
  process.exit(1);
}

const parsed = new URL(targetUrl);
const targetDatabase = parsed.pathname.replace(/^\//, '');
if (
  process.env.RESTORE_ALLOW !== '1' &&
  !targetDatabase.includes('_restore') &&
  !targetDatabase.includes('_drill')
) {
  console.error(
    `Refusing to restore into ${targetDatabase}. Use a database containing "_restore" or "_drill", or set RESTORE_ALLOW=1.`,
  );
  process.exit(1);
}

const user = decodeURIComponent(parsed.username);
const password = decodeURIComponent(parsed.password);
const container = process.env.PG_DOCKER_CONTAINER;
const restoreArguments = [
  '--clean',
  '--if-exists',
  '--no-owner',
  '--no-privileges',
  '--exit-on-error',
];

if (container) {
  execFileSync(
    'docker',
    [
      'exec',
      '-i',
      '-e',
      `PGPASSWORD=${password}`,
      container,
      'pg_restore',
      '-U',
      user,
      '-d',
      targetDatabase,
      ...restoreArguments,
    ],
    {
      input: readFileSync(backupFile),
      maxBuffer: 1024 * 1024 * 1024,
      stdio: ['pipe', 'inherit', 'inherit'],
    },
  );
} else {
  const pgRestore = process.env.PG_RESTORE ?? 'pg_restore';
  execFileSync(pgRestore, ['--dbname', targetUrl, ...restoreArguments, backupFile], {
    stdio: 'inherit',
  });
}

console.log(
  JSON.stringify({
    event: 'restore.completed',
    database: targetDatabase,
    file: backupFile,
    method: container ? 'docker' : 'local',
    restoredAt: new Date().toISOString(),
  }),
);
