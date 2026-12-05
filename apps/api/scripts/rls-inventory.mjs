/**
 * Exhaustive inventory of public tables and their RLS classification.
 *
 * `db:verify-rls` fails when a migration adds, removes, or reclassifies a public
 * table without updating this file. That keeps a new tenant table from silently
 * shipping without a policy, and it forces every deliberate exemption to carry a
 * written reason.
 *
 * `RLS_PROTECTED_TABLES` must have RLS enabled, forced, and at least one policy.
 * `RLS_EXEMPT_TABLES` must not have RLS enabled; each entry explains why the
 * table is not tenant-scoped or cannot use tenant policies safely.
 */
export const RLS_PROTECTED_TABLES = [
  'audit_events',
  'beta_feedback',
  'content_reports',
  'discussion_posts',
  'discussion_threads',
  'feature_flag_overrides',
  'feature_flags',
  'media_assets',
  'moderation_actions',
  'notification_preferences',
  'notifications',
  'page_categories',
  'page_revisions',
  'page_tags',
  'pages',
  'platform_access_reviews',
  'platform_staff',
  'search_documents',
  'step_up_grants',
  'support_access_grants',
  'wiki_categories',
  'wiki_community_settings',
  'wiki_domains',
  'wiki_memberships',
  'wiki_role_assignments',
  'wiki_tags',
  'wiki_themes',
  'wikis',
];

export const RLS_EXEMPT_TABLES = {
  // Better Auth owns these tables and performs lookups before a request user
  // context exists, so tenant policies would break sign-in and session checks.
  account: 'Better Auth identity table; queried before a user context exists.',
  user: 'Better Auth identity table; queried before a user context exists.',
  session: 'Better Auth session table; queried before a user context exists.',
  verification: 'Better Auth verification table; queried before a user context exists.',
  rateLimit: 'Better Auth rate-limit table; service-internal and not tenant-scoped.',
  twoFactor: 'Better Auth second-factor table; queried before a user context exists.',
  passkey: 'Better Auth passkey table; queried before a user context exists.',

  // Legacy identity tables from 001_identity.sql. The runtime no longer reads
  // them, but they remain in migration history and are truncated by test resets.
  users: 'Legacy identity table; no runtime queries remain.',
  sessions: 'Legacy identity table; no runtime queries remain.',
  auth_events: 'Legacy identity audit table; no runtime queries remain.',
  email_verification_tokens: 'Legacy identity token table; no runtime queries remain.',
  password_reset_tokens: 'Legacy identity token table; no runtime queries remain.',

  // Service-internal state. These rows are not addressed by tenant or user
  // context, or the runtime role has no direct access at all.
  audit_chain_state: 'Audit chain singleton; runtime role has no direct access.',
  auth_rate_limits: 'Service-internal counters keyed by an arbitrary rate key.',
  schema_migrations: 'Owner-only migration ledger.',

  // Deliberate exception documented in docs/security/RLS_DESIGN.md. A challenge
  // is selected by user id, session id, and its random challenge value, never by
  // tenant context.
  step_up_passkey_challenges: 'Session-scoped challenge; selected by user and session id.',
};

/**
 * @param {Array<{ table_name: string, enabled: boolean, forced: boolean, policy_count: number }>} rows
 */
export function compareRlsInventory(rows) {
  const byTable = new Map(rows.map((row) => [row.table_name, row]));
  const expected = new Set([...RLS_PROTECTED_TABLES, ...Object.keys(RLS_EXEMPT_TABLES)]);

  const unexpected = [...byTable.keys()].filter((name) => !expected.has(name)).sort();
  if (unexpected.length > 0) {
    throw new Error(
      `Unclassified public table(s): ${unexpected.join(', ')}. Add RLS and list each table as protected, or document why it is exempt in apps/api/scripts/rls-inventory.mjs.`,
    );
  }

  const missing = [...expected].filter((name) => !byTable.has(name)).sort();
  if (missing.length > 0) {
    throw new Error(
      `Inventory table(s) missing from the database: ${missing.join(', ')}. Run db:migrate first, or update the inventory if a table was removed.`,
    );
  }

  const problems = [];

  for (const name of RLS_PROTECTED_TABLES) {
    const row = byTable.get(name);
    if (!row.enabled) {
      problems.push(`${name}: RLS is not enabled`);
    }
    if (!row.forced) {
      problems.push(`${name}: RLS is not forced`);
    }
    if (row.policy_count < 1) {
      problems.push(`${name}: no policy is defined`);
    }
  }

  for (const name of Object.keys(RLS_EXEMPT_TABLES)) {
    const row = byTable.get(name);
    if (row.enabled) {
      problems.push(`${name}: documented as exempt but RLS is enabled`);
    }
  }

  if (problems.length > 0) {
    throw new Error(`RLS inventory check failed:\n  - ${problems.join('\n  - ')}`);
  }
}
