#!/usr/bin/env node
/**
 * Verify the staged RLS policies against a temporary non-owner role.
 *
 * The database is left unchanged: fixtures and role switches run inside one
 * transaction that is rolled back, and the temporary role is dropped.
 *
 * This proves the policy expressions, not a runtime cut-over. The API still
 * connects as the table owner, so the production blocker remains open.
 */
import { randomUUID } from 'node:crypto';
import path from 'node:path';

import { Client } from 'pg';

import { compareRlsInventory, RLS_EXEMPT_TABLES, RLS_PROTECTED_TABLES } from './rls-inventory.mjs';

try {
  process.loadEnvFile(path.join(process.cwd(), '.env'));
} catch {
  // Environment variables may be supplied by the shell or CI.
}

const databaseUrl = process.env.MIGRATION_DATABASE_URL ?? process.env.DATABASE_URL;

if (!databaseUrl) {
  console.error('MIGRATION_DATABASE_URL or DATABASE_URL is required to verify RLS.');
  process.exit(1);
}

const role = `kuroha_rls_check_${randomUUID().replaceAll('-', '').slice(0, 12)}`;
const client = new Client({ connectionString: databaseUrl });
let roleCreated = false;
let transactionOpen = false;

await client.connect();

try {
  const inventory = await client.query(
    `select klass.relname as table_name,
            klass.relrowsecurity as enabled,
            klass.relforcerowsecurity as forced,
            count(policy.oid)::integer as policy_count
       from pg_class klass
       join pg_namespace namespace on namespace.oid = klass.relnamespace
       left join pg_policy policy on policy.polrelid = klass.oid
      where namespace.nspname = 'public'
        and klass.relkind = 'r'
      group by klass.relname, klass.relrowsecurity, klass.relforcerowsecurity
      order by klass.relname`,
  );

  compareRlsInventory(inventory.rows);
  console.log(
    `RLS inventory: ${RLS_PROTECTED_TABLES.length} protected tables, ${Object.keys(RLS_EXEMPT_TABLES).length} documented exemptions.`,
  );

  await client.query(`create role ${role}`);
  roleCreated = true;
  await client.query(`grant usage on schema public to ${role}`);
  await client.query(
    `grant select, insert, update, delete
        on beta_feedback, notifications, notification_preferences, pages to ${role}`,
  );
  await client.query(`grant select, insert on audit_events to ${role}`);
  await client.query(`grant select on wikis, wiki_memberships to ${role}`);
  await client.query(`grant execute on function audit_events_chain() to ${role}`);

  await client.query('begin');
  transactionOpen = true;

  const userA = randomUUID();
  const userB = randomUUID();
  const wikiA = randomUUID();
  const wikiB = randomUUID();

  await client.query(
    `insert into "user" (id, name, email, "emailVerified", "createdAt", "updatedAt")
     values ($1, 'RLS A', $2, true, now(), now()),
            ($3, 'RLS B', $4, true, now(), now())`,
    [userA, `rls-a-${userA}@example.test`, userB, `rls-b-${userB}@example.test`],
  );

  await client.query(
    `insert into wikis (id, slug, name, owner_user_id, status, visibility)
     values ($1, $2, 'RLS Wiki A', $3, 'active', 'public'),
            ($4, $5, 'RLS Wiki B', $6, 'active', 'private')`,
    [wikiA, `rls-a-${wikiA.slice(0, 8)}`, userA, wikiB, `rls-b-${wikiB.slice(0, 8)}`, userB],
  );

  const feedbackA = randomUUID();
  const feedbackB = randomUUID();
  await client.query(
    `insert into beta_feedback (id, user_id, category, message)
     values ($1, $2, 'bug', 'RLS feedback A'), ($3, $4, 'bug', 'RLS feedback B')`,
    [feedbackA, userA, feedbackB, userB],
  );

  const notificationA = randomUUID();
  const notificationB = randomUUID();
  await client.query(
    `insert into notifications (id, recipient_user_id, type, payload)
     values ($1, $2, 'discussion.reply', '{}'::jsonb),
            ($3, $4, 'discussion.reply', '{}'::jsonb)`,
    [notificationA, userA, notificationB, userB],
  );

  const auditA = randomUUID();
  const auditB = randomUUID();
  await client.query(
    `insert into audit_events (id, actor_user_id, wiki_id, action, target_type)
     values ($1, $2, $3, 'rls.check', 'wiki'),
            ($4, $5, $6, 'rls.check', 'wiki')`,
    [auditA, userA, wikiA, auditB, userB, wikiB],
  );

  const pageA = randomUUID();
  const pageB = randomUUID();
  await client.query(
    `insert into pages (id, wiki_id, slug, title, status, created_by, updated_by)
     values ($1, $2, 'rls-page', 'RLS Page A', 'published', $3, $3),
            ($4, $5, 'rls-page', 'RLS Page B', 'published', $6, $6)`,
    [pageA, wikiA, userA, pageB, wikiB, userB],
  );
  const revisionA = randomUUID();
  const revisionB = randomUUID();
  await client.query(
    `insert into page_revisions
       (id, wiki_id, page_id, revision_number, content_source, rendered_content,
        content_hash, renderer_version, author_id)
     values ($1, $2, $3, 1, 'RLS page A', '<p>RLS page A</p>', repeat('a', 64), 'rls', $4),
            ($5, $6, $7, 1, 'RLS page B', '<p>RLS page B</p>', repeat('b', 64), 'rls', $8)`,
    [revisionA, wikiA, pageA, userA, revisionB, wikiB, pageB, userB],
  );
  await client.query(
    `update pages
        set current_revision_id = $2,
            published_revision_id = $2,
            revision_seq = 1,
            published_at = now()
      where id = $1`,
    [pageA, revisionA],
  );
  await client.query(
    `update pages
        set current_revision_id = $2,
            published_revision_id = $2,
            revision_seq = 1,
            published_at = now()
      where id = $1`,
    [pageB, revisionB],
  );

  await client.query(`set local role ${role}`);

  // 1. A signed-in user with no Wiki context sees only their own rows.
  await setContext(client, { userId: userA });

  // The audit trigger is SECURITY DEFINER, so the runtime role can append an
  // event without direct rights on audit_chain_state. The insert policy also
  // requires the Wiki context to match the event's Wiki.
  await setContext(client, { userId: userA, wikiId: wikiA });
  await client.query(
    `insert into audit_events (id, actor_user_id, wiki_id, action, target_type)
     values ($1, $2, $3, 'rls.append', 'wiki')`,
    [randomUUID(), userA, wikiA],
  );
  await setContext(client, { userId: userA });
  await expectCount(
    client,
    `select count(*)::integer as count from beta_feedback where user_id in ($1, $2)`,
    [userA, userB],
    1,
    'user A own feedback',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from notifications where recipient_user_id in ($1, $2)`,
    [userA, userB],
    1,
    'user A own notifications',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from audit_events
      where actor_user_id in ($1, $2) or wiki_id in ($3, $4)`,
    [userA, userB, wikiA, wikiB],
    2,
    'user A own audit events',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from notification_preferences where user_id in ($1, $2)`,
    [userA, userB],
    0,
    'user A has no preferences',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from pages where wiki_id in ($1, $2)`,
    [wikiA, wikiB],
    0,
    'user A without Wiki context has no pages',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from wikis where id in ($1, $2)`,
    [wikiA, wikiB],
    1,
    'user A sees only the Wiki they own',
  );

  const updated = await client.query(`update beta_feedback set status = 'resolved' where id = $1`, [
    feedbackB,
  ]);
  assertEqual(updated.rowCount, 0, 'user A cannot update user B feedback');

  const deleted = await client.query(`delete from notifications where id = $1`, [notificationB]);
  assertEqual(deleted.rowCount, 0, 'user A cannot delete user B notifications');

  const pageUpdated = await client.query(`update pages set title = 'hijacked' where id = $1`, [
    pageB,
  ]);
  assertEqual(pageUpdated.rowCount, 0, 'user A cannot update user B page');

  // 2. Cross-tenant inserts must be rejected by the WITH CHECK policies.
  await client.query('savepoint rls_insert');
  const crossTenant = await client
    .query(
      `insert into beta_feedback (user_id, category, message)
       values ($1, 'bug', 'RLS cross-tenant insert')`,
      [userB],
    )
    .then(
      () => null,
      (error) => error,
    );

  if (!crossTenant) {
    throw new Error('RLS allowed a cross-tenant feedback insert');
  }
  assertEqual(crossTenant.code, '42501', 'cross-tenant insert fails with insufficient privilege');
  await client.query('rollback to savepoint rls_insert');

  await client.query('savepoint rls_page_insert');
  const crossTenantPage = await client
    .query(
      `insert into pages (wiki_id, slug, title, created_by, updated_by)
       values ($1, 'rls-intruder', 'RLS Intruder', $2, $2)`,
      [wikiB, userA],
    )
    .then(
      () => null,
      (error) => error,
    );

  if (!crossTenantPage) {
    throw new Error('RLS allowed a cross-tenant page insert');
  }
  assertEqual(
    crossTenantPage.code,
    '42501',
    'cross-tenant page insert fails with insufficient privilege',
  );
  await client.query('rollback to savepoint rls_page_insert');

  // 3. Wiki context widens audit visibility to that Wiki; other tenants stay hidden.
  await setContext(client, { userId: userA, wikiId: wikiB });
  await expectCount(
    client,
    `select count(*)::integer as count from audit_events
      where actor_user_id in ($1, $2) or wiki_id in ($3, $4)`,
    [userA, userB, wikiA, wikiB],
    3,
    'wiki B audit plus user A audit',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from beta_feedback where user_id in ($1, $2)`,
    [userA, userB],
    1,
    'wiki context does not widen feedback',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from pages where wiki_id in ($1, $2)`,
    [wikiA, wikiB],
    1,
    'wiki B context sees only wiki B pages',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from wikis where id in ($1, $2)`,
    [wikiA, wikiB],
    2,
    'wiki B context plus owned wiki A',
  );

  // 4. Missing context fails closed.
  await setContext(client, {});
  await expectCount(
    client,
    `select count(*)::integer as count from beta_feedback where user_id in ($1, $2)`,
    [userA, userB],
    0,
    'no context beta feedback',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from notifications where recipient_user_id in ($1, $2)`,
    [userA, userB],
    0,
    'no context notifications',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from audit_events
      where actor_user_id in ($1, $2) or wiki_id in ($3, $4)`,
    [userA, userB, wikiA, wikiB],
    0,
    'no context audit events',
  );

  // 5. Platform context sees every tenant row.
  await setContext(client, { platform: true });
  await expectCount(
    client,
    `select count(*)::integer as count from beta_feedback where user_id in ($1, $2)`,
    [userA, userB],
    2,
    'platform beta feedback',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from notifications where recipient_user_id in ($1, $2)`,
    [userA, userB],
    2,
    'platform notifications',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from audit_events
      where actor_user_id in ($1, $2) or wiki_id in ($3, $4)`,
    [userA, userB, wikiA, wikiB],
    3,
    'platform audit events',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from pages where wiki_id in ($1, $2)`,
    [wikiA, wikiB],
    2,
    'platform pages',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from wikis where id in ($1, $2)`,
    [wikiA, wikiB],
    2,
    'platform wikis',
  );

  // 6. System context behaves the same for background work.
  await setContext(client, { system: true });
  await expectCount(
    client,
    `select count(*)::integer as count from beta_feedback where user_id in ($1, $2)`,
    [userA, userB],
    2,
    'system beta feedback',
  );

  // 7. Public read context sees only published content in active public wikis.
  await setContext(client, { public: true });
  await expectCount(
    client,
    `select count(*)::integer as count from wikis where id in ($1, $2)`,
    [wikiA, wikiB],
    1,
    'public sees only the public Wiki',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from pages where wiki_id in ($1, $2)`,
    [wikiA, wikiB],
    1,
    'public sees only the public published page',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from beta_feedback where user_id in ($1, $2)`,
    [userA, userB],
    0,
    'public context cannot read feedback',
  );
  await expectCount(
    client,
    `select count(*)::integer as count from audit_events
      where actor_user_id in ($1, $2) or wiki_id in ($3, $4)`,
    [userA, userB, wikiA, wikiB],
    0,
    'public context cannot read audit events',
  );

  console.log('RLS verification passed:');
  console.log('  - cross-tenant select/update/delete returned no rows');
  console.log('  - cross-tenant feedback and page inserts were rejected with 42501');
  console.log('  - missing context returned no rows');
  console.log('  - Wiki context was scoped to one Wiki');
  console.log('  - public context saw only published content in a public Wiki');
  console.log('  - the audit trigger appended as a non-owner role');
  console.log('  - platform and system contexts saw all fixtures');
} catch (error) {
  console.error(`RLS verification failed: ${error instanceof Error ? error.message : error}`);
  process.exitCode = 1;
} finally {
  if (transactionOpen) {
    try {
      await client.query('rollback');
    } catch {
      // The transaction may already be aborted.
    }
  }

  if (roleCreated) {
    try {
      await client.query(`drop owned by ${role}`);
      await client.query(`drop role ${role}`);
    } catch (error) {
      console.error(
        `Could not drop temporary role ${role}: ${error instanceof Error ? error.message : error}`,
      );
    }
  }

  await client.end();
}

async function setContext(
  connection,
  { userId = '', wikiId = '', platform = false, system = false, public: isPublic = false },
) {
  await connection.query(
    `select set_config('app.user_id', $1, true),
            set_config('app.wiki_id', $2, true),
            set_config('app.platform', $3, true),
            set_config('app.system', $4, true),
            set_config('app.public', $5, true)`,
    [userId, wikiId, platform ? 'on' : 'off', system ? 'on' : 'off', isPublic ? 'on' : 'off'],
  );
}

async function expectCount(connection, sql, values, expected, label) {
  const result = await connection.query(sql, values);
  const actual = result.rows[0]?.count;
  assertEqual(actual, expected, `${label}: expected ${expected} rows, got ${actual}`);
}

function assertEqual(actual, expected, message) {
  if (actual !== expected) {
    throw new Error(message);
  }
}
