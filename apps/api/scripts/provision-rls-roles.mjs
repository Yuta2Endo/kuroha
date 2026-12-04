#!/usr/bin/env node
/**
 * Provision the RLS roles and the runtime table grants.
 *
 * Run this as the database owner through MIGRATION_DATABASE_URL. It creates the
 * roles, enables login for the app role when KUROHA_APP_PASSWORD is set, and
 * grants the privileges the API needs at runtime. FORCE ROW LEVEL SECURITY is
 * installed by migration 019.
 *
 * Roles:
 *   kuroha_migrator - schema owner for a later ownership transfer (NOLOGIN)
 *   kuroha_app      - API runtime role, subject to RLS
 *
 * The script refuses to run against a non-local database unless
 * RLS_PROVISION_CONFIRM=yes is set. Set KUROHA_APP_PASSWORD to give the app
 * role a password when the runtime actually needs to log in; an existing role
 * is switched to LOGIN with that password.
 */
import path from 'node:path';

import { Client } from 'pg';

try {
  process.loadEnvFile(path.join(process.cwd(), '.env'));
} catch {
  // Environment variables may be supplied by the shell or CI.
}

const databaseUrl = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('MIGRATION_DATABASE_URL or DATABASE_URL is required to provision RLS roles.');
  process.exit(1);
}

const parsed = new URL(databaseUrl);
const localHosts = new Set(['localhost', '127.0.0.1', '::1', '[::1]']);

if (!localHosts.has(parsed.hostname) && process.env.RLS_PROVISION_CONFIRM !== 'yes') {
  console.error(
    `Refusing to create cluster roles on ${parsed.hostname}. Set RLS_PROVISION_CONFIRM=yes after reviewing the target.`,
  );
  process.exit(1);
}

const database = decodeURIComponent(parsed.pathname.replace(/^\//, ''));
const appPassword = process.env.KUROHA_APP_PASSWORD ?? '';
const appRole = 'kuroha_app';
const migratorRole = 'kuroha_migrator';

const client = new Client({ connectionString: databaseUrl });
await client.connect();

try {
  const roleOptions = appPassword ? `login password ${quoteLiteral(appPassword)}` : 'nologin';

  await client.query(`
    do $$
    begin
      if not exists (select 1 from pg_roles where rolname = '${appRole}') then
        create role ${appRole} ${roleOptions};
      end if;
      if not exists (select 1 from pg_roles where rolname = '${migratorRole}') then
        create role ${migratorRole} nologin;
      end if;
    end
    $$;
  `);

  if (appPassword) {
    await client.query(`alter role ${appRole} login password ${quoteLiteral(appPassword)}`);
  }

  await client.query(`grant connect on database ${quoteIdent(database)} to ${appRole}`);
  await client.query(`grant usage on schema public to ${appRole}`);
  await client.query(`grant usage on schema public to ${migratorRole}`);

  // Exclude migration bookkeeping and the audit chain cursor. The audit chain
  // trigger is SECURITY DEFINER, so runtime inserts do not need the cursor.
  const tables = await client.query(`
    select schemaname, tablename
      from pg_tables
     where schemaname = 'public'
       and tablename not in ('schema_migrations', 'audit_chain_state')
     order by tablename
  `);

  for (const row of tables.rows) {
    await client.query(
      `grant select, insert, update, delete on ${quoteIdent(row.schemaname)}.${quoteIdent(
        row.tablename,
      )} to ${appRole}`,
    );
  }

  await client.query(`grant usage, select on all sequences in schema public to ${appRole}`);
  await client.query(`grant execute on all functions in schema public to ${appRole}`);
  await client.query(`
    alter default privileges in schema public
      grant select, insert, update, delete on tables to ${appRole}
  `);
  await client.query(`
    alter default privileges in schema public
      grant usage, select on sequences to ${appRole}
  `);

  console.log(`Provisioned ${appRole} and ${migratorRole} on ${database}.`);
  console.log('FORCE ROW LEVEL SECURITY is on; the API must connect as kuroha_app.');
} finally {
  await client.end();
}

function quoteIdent(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function quoteLiteral(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}
