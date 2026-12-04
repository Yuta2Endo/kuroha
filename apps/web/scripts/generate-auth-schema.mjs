import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';

import { betterAuth } from 'better-auth';
import { getMigrations } from 'better-auth/db/migration';
import { Pool } from 'pg';

const databaseUrl =
  process.env.DATABASE_URL ?? 'postgresql://kuroha:kuroha_local_dev@localhost:5432/kuroha';
const pool = new Pool({ connectionString: databaseUrl, max: 2 });

const auth = betterAuth({
  database: pool,
  secret: 'schema-generation-secret-at-least-32-characters',
  baseURL: 'http://localhost:3000',
  basePath: '/api/auth',
  emailAndPassword: {
    enabled: true,
    requireEmailVerification: true,
    minPasswordLength: 12,
    maxPasswordLength: 128,
  },
  emailVerification: {
    sendOnSignUp: true,
  },
  session: {
    expiresIn: 60 * 60 * 24 * 30,
    updateAge: 60 * 60 * 24,
  },
  user: {
    additionalFields: {
      locale: { type: 'string', required: false, defaultValue: 'en', input: true },
      theme: { type: 'string', required: false, defaultValue: 'dark', input: true },
      reduceMotion: { type: 'boolean', required: false, defaultValue: false, input: true },
    },
  },
  rateLimit: {
    enabled: true,
    window: 60,
    max: 100,
    storage: 'database',
    customRules: {
      '/sign-in/email': { window: 900, max: 10 },
      '/sign-up/email': { window: 3600, max: 5 },
      '/request-password-reset': { window: 900, max: 5 },
    },
  },
  advanced: {
    database: { generateId: 'uuid' },
  },
});

const migrations = await getMigrations(auth.options, { throwOnUnsafe: false });
const sql = await migrations.compileMigrations();

if (migrations.schemaProblems.length > 0) {
  console.error('Schema problems:');
  for (const problem of migrations.schemaProblems) console.error(`- ${problem}`);
}

if (migrations.unsafeChanges.length > 0) {
  console.error('Unsafe changes:');
  for (const change of migrations.unsafeChanges) console.error(`- ${change}`);
}

const output = resolve('apps/api/db/migrations/002_better_auth.sql');
writeFileSync(
  output,
  `-- Generated from better-auth 1.7.29 schema for PostgreSQL.\n-- Review before applying. Do not edit by hand without regenerating.\n\n${sql}\n`,
  'utf8',
);

console.log(`Wrote ${output}`);
console.log(
  `Created tables: ${migrations.toBeCreated.map((table) => table.table).join(', ') || 'none'}`,
);
console.log(`Added columns: ${Object.keys(migrations.toBeAdded).length}`);
console.log(`Added indexes: ${migrations.toBeAddedIndexes.length}`);

await pool.end();
