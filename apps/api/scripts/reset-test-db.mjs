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
      beta_feedback,
      platform_access_reviews,
      support_access_grants,
      platform_staff,
      feature_flag_overrides,
      feature_flags,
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
      step_up_passkey_challenges,
      step_up_grants,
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
  await client.query(`
    INSERT INTO feature_flags (key, name, description, enabled, rollout_percentage, is_public)
    VALUES (
      'community.talk_pages',
      'Community talk pages',
      'Kill switch for public talk pages and discussion write APIs.',
      true,
      100,
      true
    )
    ON CONFLICT (key) DO NOTHING
  `);
  await client.query(`
    UPDATE audit_chain_state
       SET last_sequence = 0, last_hash = repeat('0', 64), updated_at = now()
     WHERE id = true
  `);
  await client.query(`
    DO $$
    BEGIN
      IF EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'kuroha_app') THEN
        -- Test-only privileges: the suite truncates tables between cases and
        -- resets the audit cursor directly. Production grants stay narrower.
        EXECUTE 'GRANT TRUNCATE ON ALL TABLES IN SCHEMA public TO kuroha_app';
        EXECUTE 'GRANT SELECT, UPDATE ON audit_chain_state TO kuroha_app';
      END IF;
    END
    $$;
  `);
  console.log('Reset KUROHA test database rows.');
} finally {
  await client.end();
}
