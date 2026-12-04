#!/usr/bin/env node
/**
 * Provision the staged RLS roles.
 *
 * This does not switch the API to the non-owner role and does not enable
 * FORCE ROW LEVEL SECURITY. It creates the roles and grants the minimum table
 * privileges needed for a later runtime cut-over.
 *
 * Roles:
 *   kuroha_migrator - schema owner for a later ownership transfer (NOLOGIN)
 *   kuroha_app      - API runtime role, subject to RLS when it is used
 *
 * The script refuses to run against a non-local database unless
 * RLS_PROVISION_CONFIRM=yes is set. Set KUROHA_APP_PASSWORD to give the app
 * role a password when the runtime actually needs to log in.
 */
import path from 'node:path';

import { Client } from 'pg';

try {
  process.loadEnvFile(path.join(process.cwd(), '.env'));
} catch {
  // Environment variables may be supplied by the shell or CI.
}

const databaseUrl = process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('DATABASE_URL is required to provision RLS roles.');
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

  await client.query(`grant connect on database ${quoteIdent(database)} to ${appRole}`);
  await client.query(`grant usage on schema public to ${appRole}`);
  await client.query(`grant usage on schema public to ${migratorRole}`);

  // Exclude migration bookkeeping and the audit chain cursor. The audit chain
  // trigger currently runs with invoker rights, so a runtime cut-over still
  // needs a SECURITY DEFINER trigger or an explicit, reviewed grant.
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
  console.log('RLS policies are installed, but the API still connects as the owner.');
  console.log('Switching DATABASE_URL to the app role is a separate, reviewed step.');
} finally {
  await client.end();
}

function quoteIdent(value) {
  return `"${String(value).replaceAll('"', '""')}"`;
}

function quoteLiteral(value) {
  return `'${String(value).replaceAll("'", "''")}'`;
}
