# 05 — Core Data Model

> **Implementation note (Stage 04):** Better Auth owns the physical identity
> tables. Wiki tenancy uses `wikis`, `wiki_domains`, `wiki_memberships`,
> `wiki_role_assignments`, and append-only `audit_events` in
> `apps/api/db/migrations/003_tenancy.sql`. The logical model below remains the
> target for content, media, search, and community entities.

This is a logical model, not a finalized Prisma schema. Exact fields, indexes, constraints, and deletion policies must be validated during implementation design.

## 1. Core entities

### Platform identity
- `User(id, email_normalized, display_name, avatar_media_id, locale, status, created_at)`
- `ExternalIdentity(id, user_id, provider, subject, created_at)`
- `Session(id, user_id, expires_at, revoked_at, metadata)`
- `PlatformRole(user_id, role)`
- `UserPreference(user_id, key, value)`

### Tenant
- `Wiki(id, slug, name, description, visibility, status, owner_user_id, default_locale, created_at, updated_at)`
- `WikiDomain(id, wiki_id, hostname, verification_status, tls_status, is_primary)`
- `WikiSetting(wiki_id, key, value)`
- `WikiTheme(wiki_id, theme_config, logo_media_id, icon_media_id)`
- `WikiMembership(id, wiki_id, user_id, status, joined_at)`
- `WikiRoleAssignment(id, wiki_id, user_id, role)`
- `WikiInvitation(id, wiki_id, email, role, token_hash, expires_at, accepted_at)`

### Content
- `Page(id, wiki_id, namespace_id, slug, title, status, current_revision_id, created_by, updated_at)`
- `PageRevision(id, wiki_id, page_id, revision_number, content_source, rendered_content, summary, author_id, created_at, moderation_status)`
- `Category(id, wiki_id, parent_id, slug, name)`
- `PageCategory(page_id, category_id)`
- `Tag(id, wiki_id, slug, name)`
- `PageTag(page_id, tag_id)`
- `Namespace(id, wiki_id, key, label, policy)`
- `PageRedirect(id, wiki_id, source_slug, target_page_id)`

### Community and moderation
- `DiscussionThread(id, wiki_id, page_id, created_by, status, created_at)`
- `DiscussionPost(id, wiki_id, thread_id, author_id, body, status, created_at)`
- `ContentReport(id, wiki_id, reporter_id, target_type, target_id, reason, status)`
- `ModerationAction(id, wiki_id, actor_id, target_type, target_id, action, reason, created_at)`
- `Notification(id, recipient_user_id, type, payload, read_at, created_at)`

### Media and audit
- `MediaAsset(id, wiki_id, owner_user_id, object_key, mime_type, size_bytes, checksum, scan_status, visibility)`
- `AuditEvent(id, actor_user_id, wiki_id, action, target_type, target_id, reason, metadata_redacted, created_at)`
- `OutboxEvent(id, aggregate_type, aggregate_id, event_type, payload, created_at, processed_at)`

## 2. Data invariants

- Tenant-owned rows have non-null `wiki_id`.
- Composite uniqueness should include `wiki_id`, e.g. `(wiki_id, slug)`.
- Foreign keys must prevent cross-tenant references where possible.
- `Page.current_revision_id` must reference a revision of the same page and Wiki.
- Published revisions are immutable.
- Revision numbers are unique per page.
- Email uniqueness uses normalized form and verified-account policy.
- Domain hostnames are normalized and globally unique.
- Audit events are append-only for normal application roles.
- Hard deletes are restricted to controlled retention jobs.

## 3. Indexing guidance

- B-tree: tenant + slug, tenant + status + updated_at, membership user + wiki.
- Full-text/search: separate search index with tenant and visibility metadata.
- Unique: normalized hostname; `(wiki_id, slug)`; `(page_id, revision_number)`.
- Add indexes based on observed query plans; avoid speculative indexes.

## 4. Migrations

- Every migration reviewed and tested on a production-like dataset.
- Prefer additive expand/contract migrations.
- Large backfills run as resumable jobs, not long blocking migrations.
- Take and verify backups before risky schema changes.
- Define rollback or forward-fix strategy per migration.
- Never edit production data manually without a recorded change plan.

## 5. Stage 06 implementation note

Migration `apps/api/db/migrations/006_content.sql` implements the content subset:
`pages`, `page_revisions`, `wiki_categories`, `wiki_tags`, `page_categories`, and
`page_tags`. Pages keep a working `current_revision_id` and a separate
`published_revision_id`, so editing a published page does not replace public
content until an explicit publish. Composite foreign keys enforce that revisions,
taxonomy links, and page pointers stay inside one Wiki. A database trigger rejects
updates to `page_revisions`; deletes remain available for retention and cascade
handling. See `docs/adr/0007-content-model-and-safe-rendering.md`.

## 6. Stage 07 implementation note

Migration `apps/api/db/migrations/007_media_search.sql` implements the Stage 07 subset: `media_assets` stores scoped upload state, hashes, normalized image dimensions, storage keys, and scan/processing status; `search_documents` is a derived PostgreSQL full-text projection with a generated `simple` `tsvector`. Search rows are never authoritative: every public query re-joins `pages` and `wikis`. Media delivery does the same. See `docs/adr/0008-media-and-search.md`.

## 7. Stage 08 implementation note

Migration `008_community.sql` implements `discussion_threads`, `discussion_posts`, `content_reports`, `moderation_actions`, `notifications`, and `wiki_community_settings`. `009_notification_preferences.sql` adds the in-app notification toggle. Threads/posts carry explicit `wiki_id` and sanitized rendered bodies; page-scoped threads use a composite page/Wiki FK. Reports and moderation actions are tenant-scoped, reason-coded, and audited. See `docs/adr/0009-community-and-moderation.md`.

## 8. Stage 09 implementation note

Migration `010_platform_admin.sql` implements `platform_staff`, `support_access_grants`, `platform_access_reviews`, `feature_flags`, and `feature_flag_overrides`. It expands notification types for platform events and upgrades `audit_events` with `chain_sequence`, `prev_hash`, and `event_hash`, backed by `audit_chain_state` and the `audit_verify_chain()` function. Platform staff are separate from Wiki roles; support access is tenant-scoped and time-boxed. See `docs/adr/0010-platform-administration.md`.
