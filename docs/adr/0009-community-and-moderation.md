# ADR 0009: Community discussions, reports, and moderation

- Status: accepted for local Stage 08
- Date: 2026-12-04
- Scope: Stage 08 community and moderation

## Context

Stage 08 must add discussions, notifications, reports, and moderation queues,
with Wiki-level moderation policies and audit records. The gate is that abuse
and moderation scenarios pass. The platform already has host-derived tenants,
memberships and roles, append-only audit events, sanitized Markdown, and
in-app accounts.

## Decisions

### Discussions are tenant-scoped and page-scoped

`discussion_threads` belongs to one Wiki and may reference one published page.
Threads are readable publicly only when the Wiki is active and public or
unlisted. A private, draft, suspended, archived, deleted, or unknown Wiki
returns 404. Page-scoped threads require the page to be published, so talk pages
cannot expose draft titles or content.

Discussions are enabled by default and can be disabled per Wiki in
`wiki_community_settings`. Disabling discussions hides the forum and rejects new
threads and replies with a conflict response. Reporting has its own per-Wiki
switch.

Bodies are controlled Markdown rendered by the existing server-side sanitizer.
Raw HTML is escaped, scripts and event handlers cannot survive rendering, and
the stored source is not exposed through the public API.

### Participation requires membership

Anonymous readers can read visible threads and posts. Starting a thread or
replying requires an active Wiki membership with `community:post`. Non-members
receive 404 for write attempts, preserving the tenant-existence policy.

Role permissions:

| Permission | owner | admin | editor | moderator | member |
|---|---:|---:|---:|---:|---:|
| `community:read` | yes | yes | yes | yes | yes |
| `community:post` | yes | yes | yes | yes | yes |
| `community:moderate` | yes | yes | no | yes | no |
| `community:settings` | yes | yes | no | no | no |

### Reports use reason codes and prevent duplicate open reports

Any signed-in user who can access the Wiki can report a thread, post, or page,
except their own content. Private Wikis require membership. Reports store a
controlled reason code (`spam`, `abuse`, `harassment`, `misinformation`,
`off_topic`, `other`) and optional text. A partial unique index prevents the same
reporter from keeping multiple open reports for one target.

Moderators are notified through in-app notifications. Notification payloads
contain only a short type, message, and internal link; they do not include
private content or reporter identity beyond what the moderation queue shows to
authorized moderators.

### Moderation actions are reason-coded and audited

Moderators can hide, restore, lock, and unlock threads; hide and restore posts;
and resolve, dismiss, or escalate reports. Every action requires a reason code
and optional note, writes a `moderation_actions` row, and records an append-only
audit event. A hidden thread or post disappears from public reads; a locked
thread remains readable but rejects replies. Page reports currently support
report-level actions only, because page hiding is a content-lifecycle concern.

Affected authors receive an in-app notification for content actions. The
notification honors the user's `notification_preferences.in_app_enabled`
setting. Reports to moderators are operational and are still delivered while a
moderator has in-app notifications enabled.

### Notifications are in-app only

Notifications are stored in `notifications` and scoped to the recipient. There
is no email delivery for community events yet. Listing, marking one read, and
marking all read require the authenticated recipient; another user receives 404
rather than learning whether the notification exists.

### Abuse controls

Community actions use fixed-window limits backed by the existing
`auth_rate_limits` table: five threads per hour, thirty posts per ten minutes,
and twenty reports per hour per user. Exceeding a limit returns 429. Bodies are
limited to 20,000 characters, titles to 200, report notes to 1,000, and public
forum reads to 30 threads with a bounded post set. There is no media in
discussions in this stage.

## Consequences

- Community content follows tenant boundaries and existing role checks.
- Moderation leaves a durable action and audit trail.
- Hiding content does not delete it; moderators can restore it.
- Notifications are privacy-preserving but limited to the web application.
- Rate limits reduce trivial spam but are not a full anti-abuse system.
- Report queue reads perform bounded per-target lookups; pagination is not yet
  cursor-based.

## Follow-ups

- Add email or digest notifications with explicit preferences.
- Add moderator assignment, appeals, and report SLA tracking.
- Add cursor pagination, search/filter by target, and bulk actions.
- Add thread editing/deletion and post editing with revision history.
- Add rate-limit telemetry, anomaly detection, and CAPTCHA for anonymous abuse.
- Add PostgreSQL RLS as defense in depth.
- Add moderation retention and legal-hold policy.
