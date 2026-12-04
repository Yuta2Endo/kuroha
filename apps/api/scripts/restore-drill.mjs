import { execFileSync } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { rmSync, writeFileSync } from 'node:fs';
import os from 'node:os';
import path from 'node:path';

try {
  process.loadEnvFile();
} catch {
  // Environment variables may be supplied by the shell.
}

const sourceUrl =
  process.env.DRILL_DATABASE_URL ?? process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
const container = process.env.PG_DOCKER_CONTAINER;
const targetDatabase = process.env.RESTORE_DRILL_DATABASE ?? 'kuroha_restore_drill';
const keep = process.env.RESTORE_DRILL_KEEP === '1';

if (!sourceUrl) {
  console.error('DATABASE_URL or DRILL_DATABASE_URL is required.');
  process.exit(1);
}
if (!container) {
  console.error(
    'PG_DOCKER_CONTAINER is required for the automated drill. Use the documented local commands otherwise.',
  );
  process.exit(1);
}
if (!targetDatabase.endsWith('_restore_drill') && !targetDatabase.endsWith('_drill')) {
  console.error(`Refusing to use drill database ${targetDatabase}.`);
  process.exit(1);
}

const parsed = new URL(sourceUrl);
const sourceDatabase = parsed.pathname.replace(/^\//, '');
const user = decodeURIComponent(parsed.username);
const password = decodeURIComponent(parsed.password);
const env = ['-e', `PGPASSWORD=${password}`];
const tempFile = path.join(os.tmpdir(), `kuroha-drill-${randomUUID()}.dump`);

function docker(args, options = {}) {
  return execFileSync('docker', ['exec', ...env, ...args], {
    maxBuffer: 1024 * 1024 * 1024,
    ...options,
  });
}

function counts(database) {
  const output = docker([
    container,
    'psql',
    '-U',
    user,
    '-d',
    database,
    '-At',
    '-F',
    '|',
    '-c',
    `select (select count(*) from schema_migrations),
            (select count(*) from wikis),
            (select count(*) from "user"),
            (select valid from audit_verify_chain())`,
  ])
    .toString('utf8')
    .trim();
  const [migrations, wikis, users, auditValid] = output.split('|');
  return {
    migrations: Number(migrations),
    wikis: Number(wikis),
    users: Number(users),
    auditValid: auditValid === 't',
  };
}

try {
  const sourceCounts = counts(sourceDatabase);

  docker([container, 'dropdb', '-U', user, '--if-exists', targetDatabase], {
    stdio: 'inherit',
  });
  docker([container, 'createdb', '-U', user, targetDatabase], { stdio: 'inherit' });

  const dump = docker([
    container,
    'pg_dump',
    '-U',
    user,
    '-d',
    sourceDatabase,
    '--format=custom',
    '--no-owner',
    '--no-privileges',
  ]);
  writeFileSync(tempFile, dump);

  docker(
    [
      '-i',
      container,
      'pg_restore',
      '-U',
      user,
      '-d',
      targetDatabase,
      '--no-owner',
      '--no-privileges',
    ],
    {
      input: dump,
    },
  );

  const restoredCounts = counts(targetDatabase);
  const matches =
    sourceCounts.migrations === restoredCounts.migrations &&
    sourceCounts.wikis === restoredCounts.wikis &&
    sourceCounts.users === restoredCounts.users &&
    restoredCounts.auditValid;

  console.log(
    JSON.stringify(
      {
        event: 'restore.drill',
        sourceDatabase,
        targetDatabase,
        sourceCounts,
        restoredCounts,
        matches,
        kept: keep,
        completedAt: new Date().toISOString(),
      },
      null,
      2,
    ),
  );

  if (!matches) {
    process.exitCode = 1;
  }
} finally {
  rmSync(tempFile, { force: true });
  if (!keep) {
    try {
      docker([container, 'dropdb', '-U', user, '--if-exists', targetDatabase], {
        stdio: 'inherit',
      });
    } catch {
      // Preserve the original failure; cleanup is best effort.
    }
  }
}
