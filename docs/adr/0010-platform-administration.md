# ADR 0010: Platform administration, support access, and audit integrity

- Status: accepted for local Stage 09
- Date: 2026-12-04
- Scope: Stage 09 platform administration

## Context

Stage 09 adds privileged workflows that sit above tenant roles: tenant
operations, support access, an audit explorer, access reviews, and feature
flags. The gate is an access review plus audit verification. The platform
already has host-derived tenants, Wiki roles, append-only audit rows, in-app
notifications, and a feature-flag-shaped need for gradual rollout.

MFA for platform administrators remains a production requirement but is not
implemented in this stage. This ADR records that gap rather than pretending the
control exists.

## Decisions

### Platform staff are separate from Wiki roles

`platform_staff` grants one of three platform roles:

| Permission | platform_admin | support | auditor |
|---|---:|---:|---:|
| `platform:tenants_read` | yes | yes | no |
| `platform:tenants_manage` | yes | no | no |
| `platform:support_access` | yes | yes | no |
| `platform:audit_read` | yes | yes | yes |
| `platform:flags_manage` | yes | no | no |
| `platform:staff_manage` | yes | no | no |
| `platform:access_review` | yes | no | yes |

Platform roles do not imply Wiki membership and do not bypass tenant content
permissions. A platform administrator cannot read private article bodies or edit
tenant content through the platform API. Support access is a separate,
time-boxed grant that exposes a read-only tenant view.

The last active `platform_admin` cannot be revoked or demoted through the API,
preventing an accidental lockout. Bootstrap access is granted with
`pnpm --filter @kuroha/api platform:grant <email> <role>`; the CLI writes the same
audit event and refuses to remove the last administrator unless `--force` is
explicitly supplied.

### Tenant operations are lifecycle-only and reason-coded

Platform administrators can activate, suspend, or archive a tenant. Each action
requires a reason code and a reason of at least 10 characters, and writes
`platform.tenant_activated|suspended|archived` with the previous and next
status. Platform lifecycle transitions are broader than owner transitions:
activate accepts draft, suspended, or archived; suspend accepts active; archive
accepts draft, active, or suspended. Tenant content is never modified.

### Support access is time-boxed, read-only, and audited

`support_access_grants` stores the tenant, grantee, grantor, kind, reason, and
expiry. Standard grants last 5–480 minutes. Break-glass grants last 5–60
minutes, notify other active platform administrators in-app, and are highlighted
in access reviews.

Only active staff with `platform:support_access` can receive a grant. A support
user can grant access to themselves; granting another user requires
`platform_admin`. Expired grants are revoked before a new grant is inserted, and
only one active grant may exist per tenant and grantee.

The support view exposes tenant metadata, members, page titles and statuses,
domains, community switches, and recent audit events. It does not expose article
bodies and cannot write tenant content. Every view writes `support_access.used`.

### The audit trail is hash-chained

Stage 03 made `audit_events` append-only. Stage 09 adds `chain_sequence`,
`prev_hash`, and `event_hash`. A singleton `audit_chain_state` row serializes
inserts; a BEFORE INSERT trigger assigns the next sequence and computes a
SHA-256 hash over canonical fields, including the previous hash. Existing rows
are backfilled in `(created_at, id)` order.

`audit_verify_chain()` walks the chain, checks sequence continuity, previous
hash linkage, and recomputed hashes, then compares the final hash with
`audit_chain_state`. The platform returns `valid`, event count, the first broken
sequence, and the last good hash. Tampering cannot be performed through the API;
verification detects out-of-band changes when the database role permits them.

### Access reviews derive findings from current state

`platform_access_reviews` stores reviewer notes and a findings snapshot. The
generated review lists active staff, tenants, active support grants, recent
reviews, and findings such as:

- no active platform administrator;
- broken audit chain;
- owner without an active membership or owner role;
- active tenant without an owner or administrator role;
- break-glass grants in the last 30 days;
- expired grants that were never revoked;
- active support grants;
- tenant checks truncated at the list cap.

Findings are advisory inputs to a human review, not automatic remediation.
Recording a review writes `platform.access_reviewed` to the audit trail.

### Feature flags are real controls, not decoration

Flags have a global enabled state, a deterministic rollout percentage, a public
visibility switch, and per-tenant overrides. Rollout uses
`sha256(key:wikiId) % 100`, so the same tenant gets the same result. An override
wins over the global state. Public flags are exposed at
`GET /api/v1/public/features?wiki={slug}`.

The seeded `community.talk_pages` flag is a real kill switch. When it is off,
public discussion reads return 404, discussion writes return 409, and the
article page hides the talk link. The flag defaults to enabled.

## Consequences

- Platform privileges are explicit, reviewable, and separate from tenant roles.
- Support access cannot become standing access and leaves a durable trail.
- Audit tampering is detectable without changing the append-only contract.
- Access reviews produce evidence but still require human judgment.
- Feature flags can be rolled out gradually and overridden per tenant.
- MFA is still missing; this is a production blocker for platform staff.

## Follow-ups

- Enforce MFA and step-up authentication for platform staff and break-glass.
- Add audit retention, export, and external anchoring.
- Add support-access approval workflows and customer-visible notifications.
- Add pagination and full-text search to the audit explorer.
- Add flag scheduling, experiment analysis, and change approval.
- Add PostgreSQL RLS and stronger separation of platform and tenant data.
- Add production monitoring and alerting for audit-chain failures and
  break-glass use.
