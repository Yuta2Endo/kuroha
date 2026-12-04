# ADR 0005: Tenant model, roles, and host resolution

- **Status:** Accepted; implemented locally in Stage 04
- **Date:** 2026-12-04
- **Owners:** Project owner
- **Related:** `docs/03_SYSTEM_ARCHITECTURE.md`,
  `docs/04_MULTI_TENANCY_AND_DOMAINS.md`, `docs/05_DATA_MODEL.md`,
  `docs/06_API_CONTRACT.md`, `docs/07_SECURITY_AND_PRIVACY.md`,
  `docs/reports/STAGE_04_REPORT.md`

## Context

KUROHA is a multi-tenant platform. A Wiki is the tenant. Every Wiki-owned record
must be scoped to exactly one Wiki, and tenant context must come from a verified
host or an authenticated resource lookup, never from a client-supplied Wiki ID.
Stage 04 must establish this boundary before content, media, search, and the Wiki
workspace are added.

## Decision

1. **Shared PostgreSQL schema with explicit tenant keys.**
   - `wikis.id` is the tenant identifier.
   - Wiki-owned tables carry `wiki_id` and use composite foreign keys where a
     relationship must not cross tenants.
   - `wiki_memberships` is unique on `(wiki_id, user_id)`.
   - `wiki_role_assignments` is unique on `(wiki_id, user_id, role)` and
     references the membership composite key.
2. **Tenant context is derived server-side.**
   - `kuroha.org` and approved platform hosts resolve to the portal context.
   - `{slug}.kuroha.org` resolves to a Wiki only when the slug belongs to an
     active Wiki.
   - A custom host resolves only when the normalized hostname has a verified
     domain record, active TLS state, and an active Wiki.
   - Unknown, draft, suspended, archived, unverified, and TLS-pending hosts fail
     closed. There is no fallback tenant.
3. **Wiki lifecycle is explicit.**
   - States: `draft`, `active`, `suspended`, `archived`, `deletion_pending`,
     `deleted`.
   - Transitions require `wiki:manage_lifecycle`; every transition writes an
     audit event.
   - Suspended and archived Wikis are not publicly resolvable.
4. **A fixed role matrix is used for Stage 04.**

   | Role | Permissions |
   |---|---|
   | owner | read, update, manage members, manage domains, manage lifecycle, audit read |
   | admin | read, update, manage members, manage domains, audit read |
   | editor | read, update |
   | moderator | read, audit read |
   | member | read |

   Non-members receive `404 WIKI_NOT_FOUND` rather than a role or existence
   oracle. Owners cannot be removed or have their role replaced through the
   member endpoints.
5. **Custom domains use a DNS challenge.**
   - A random 32-byte token is generated and only its SHA-256 hash is stored.
   - The owner publishes a TXT record at `_kuroha-challenge.<hostname>`.
   - Verification marks the domain `verified`; TLS remains `pending` until an
     external certificate flow activates it.
   - A host is not routable until both domain verification and TLS activation are
     present.
6. **Audit events are append-only.**
   - `audit_events` records actor, Wiki, action, target, redacted metadata, and
     timestamp.
   - A database trigger rejects updates and deletes. Foreign keys use `RESTRICT`
     so cascading deletes cannot rewrite history.
7. **Reserved slugs and normalization are enforced in depth.**
   - Slugs are lower-case, 3–63 characters, and match a restricted pattern.
   - Infrastructure names such as `www`, `api`, `admin`, `auth`, `static`,
     `mail`, `support`, `status`, `app`, `dashboard`, `docs`, `help`, `blog`,
     `cdn`, and `media` are reserved.
   - Hostnames are normalized (lower-case, no port or trailing dot) and globally
     unique.
8. **No PostgreSQL RLS in Stage 04.**
   - Isolation currently relies on application authorization, explicit tenant
     keys, and composite database constraints.
   - RLS remains a defense-in-depth follow-up because the current `pg` connection
     model and migration tooling do not yet set a per-request database role.

## API surface

All routes are under `/api/v1` and require a Better Auth session.

| Method | Route | Permission |
|---|---|---|
| `GET` | `/wikis` | authenticated; own memberships |
| `POST` | `/wikis` | authenticated; creates a draft Wiki and owner membership |
| `GET` | `/wikis/:wikiId` | `wiki:read` |
| `PATCH` | `/wikis/:wikiId` | `wiki:update` |
| `POST` | `/wikis/:wikiId/activate` | `wiki:manage_lifecycle` |
| `POST` | `/wikis/:wikiId/suspend` | `wiki:manage_lifecycle` |
| `POST` | `/wikis/:wikiId/archive` | `wiki:manage_lifecycle` |
| `GET` | `/wikis/:wikiId/audit` | `wiki:audit_read` |
| `GET` | `/wikis/:wikiId/members` | `wiki:read` |
| `POST` | `/wikis/:wikiId/members` | `wiki:manage_members` |
| `PATCH` | `/wikis/:wikiId/members/:userId` | `wiki:manage_members` |
| `DELETE` | `/wikis/:wikiId/members/:userId` | `wiki:manage_members` |
| `GET` | `/wikis/:wikiId/domains` | `wiki:manage_domains` |
| `POST` | `/wikis/:wikiId/domains` | `wiki:manage_domains` |
| `POST` | `/wikis/:wikiId/domains/:domainId/verify` | `wiki:manage_domains` |
| `DELETE` | `/wikis/:wikiId/domains/:domainId` | `wiki:manage_domains` |
| `GET` | `/tenant/context` | public; derives context from `Host` |

## Consequences

### Positive

- Cross-tenant reads, writes, membership changes, domain changes, and audit reads
  are covered by negative tests.
- Host-derived context prevents a client from selecting a tenant by ID.
- Composite foreign keys make cross-tenant membership/role rows structurally
  invalid.
- Audit history cannot be silently rewritten through normal SQL updates.
- Custom-domain takeover is constrained by a per-domain challenge and a TLS gate.

### Costs and risks

- No RLS yet: a missed authorization check remains a critical risk.
- TLS activation is manual; there is no certificate automation or health check.
- DNS verification is synchronous in the API; a worker-based retry flow is
  still needed.
- No invitation flow, deletion/retention workflow, or domain removal grace period.
- No Wiki workspace UI, theme/settings surface, or subdomain routing yet.
- Slug changes do not yet create redirects.
- Audit retention and export are not implemented.

## Follow-ups

1. Add RLS policies with a per-request database role or a transaction-scoped
   tenant setting.
2. Move DNS verification to a retrying worker and add TLS automation.
3. Add invitations, deletion/retention, audit export, and slug redirects.
4. Build the Stage 05 workspace and host routing on top of this API.
5. Add rate limits to Wiki creation and domain verification.
6. Add MFA requirements for Wiki owners and administrators before production.
