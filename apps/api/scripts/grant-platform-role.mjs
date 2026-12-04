import path from 'node:path';

import { Client } from 'pg';

try {
  process.loadEnvFile(path.join(process.cwd(), '.env'));
} catch {
  // Environment variables may be supplied by the shell or CI.
}

const ROLES = new Set(['platform_admin', 'support', 'auditor']);
const args = process.argv.slice(2).filter((arg) => !arg.startsWith('--'));
const force = process.argv.includes('--force');
const revoke = process.argv.includes('--revoke');
const [email, role] = args;

if (!email || (!revoke && !role)) {
  console.error(
    'Usage: pnpm platform:grant <email> <platform_admin|support|auditor> [--revoke] [--force]',
  );
  process.exit(1);
}
if (role && !ROLES.has(role)) {
  console.error(`Unknown role: ${role}`);
  process.exit(1);
}

const databaseUrl = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;
if (!databaseUrl) {
  console.error('MIGRATION_DATABASE_URL or DATABASE_URL is required.');
  process.exit(1);
}

const client = new Client({ connectionString: databaseUrl });
await client.connect();

try {
  const user = await client.query(
    'select id, email, name from "user" where lower(email) = lower($1)',
    [email],
  );
  const account = user.rows[0];
  if (!account) {
    console.error(`No user found for ${email}.`);
    process.exitCode = 1;
  } else {
    await client.query('BEGIN');

    const existing = await client.query(
      'select role, status from platform_staff where user_id = $1 for update',
      [account.id],
    );
    const current = existing.rows[0];

    if (revoke) {
      if (!current) {
        console.error(`${email} does not have platform access.`);
        process.exitCode = 1;
      } else {
        if (current.role === 'platform_admin' && current.status === 'active' && !force) {
          const others = await client.query(
            `select count(*)::text as count from platform_staff
              where role = 'platform_admin' and status = 'active' and user_id <> $1`,
            [account.id],
          );
          if (Number(others.rows[0]?.count ?? 0) === 0) {
            throw new Error(
              'Refusing to remove the last active platform administrator. Use --force to override.',
            );
          }
        }
        await client.query(
          `update platform_staff
              set status = 'revoked', revoked_at = now()
            where user_id = $1`,
          [account.id],
        );
        await client.query(
          `insert into audit_events
             (actor_user_id, wiki_id, action, target_type, target_id, reason, metadata_redacted)
           values (null, null, 'platform.staff_revoked', 'platform_staff', $1, $2, $3::jsonb)`,
          [
            account.id,
            'Revoked through the bootstrap CLI.',
            JSON.stringify({ email: account.email, source: 'bootstrap_cli', forced: force }),
          ],
        );
        console.log(`Revoked platform access for ${account.email}.`);
      }
    } else {
      await client.query(
        `insert into platform_staff (user_id, role, status, granted_by_user_id)
         values ($1, $2, 'active', null)
         on conflict (user_id) do update
           set role = excluded.role,
               status = 'active',
               revoked_at = null,
               granted_by_user_id = null,
               granted_at = now()`,
        [account.id, role],
      );
      await client.query(
        `insert into audit_events
           (actor_user_id, wiki_id, action, target_type, target_id, reason, metadata_redacted)
         values (null, null, 'platform.staff_granted', 'platform_staff', $1, $2, $3::jsonb)`,
        [
          account.id,
          'Granted through the bootstrap CLI.',
          JSON.stringify({ email: account.email, role, source: 'bootstrap_cli' }),
        ],
      );
      console.log(`Granted ${role} platform access to ${account.email}.`);
    }

    await client.query('COMMIT');
  }
} catch (error) {
  await client.query('ROLLBACK').catch(() => undefined);
  console.error(error instanceof Error ? error.message : error);
  process.exitCode = 1;
} finally {
  await client.end();
}
