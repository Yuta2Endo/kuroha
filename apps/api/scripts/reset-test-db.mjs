import { Client } from 'pg';

const connectionString =
  process.env.TEST_DATABASE_URL ??
  'postgresql://kuroha:kuroha_local_dev@localhost:5432/kuroha_test';

const database = new URL(connectionString).pathname.replace(/^\//, '');
if (database !== 'kuroha_test') {
  throw new Error(`Refusing to reset non-test database: ${database}`);
}

const client = new Client({ connectionString });
await client.connect();

try {
  await client.query(`
    TRUNCATE TABLE
      notifications,
      notification_preferences,
      moderation_actions,
      content_reports,
      discussion_posts,
      discussion_threads,
      wiki_community_settings,
      search_documents,
      media_assets,
      page_tags,
      page_categories,
      wiki_tags,
      wiki_categories,
      page_revisions,
      pages,
      wiki_themes,
      audit_events,
      wiki_role_assignments,
      wiki_memberships,
      wiki_domains,
      wikis,
      "rateLimit",
      "session",
      "account",
      "verification",
      "user",
      auth_rate_limits,
      auth_events,
      sessions,
      email_verification_tokens,
      password_reset_tokens,
      users
    RESTART IDENTITY CASCADE
  `);
  console.log('Reset KUROHA test database rows.');
} finally {
  await client.end();
}
