# 04 — Multi-Tenancy, Isolation, and Domains

> **Implementation note (Stage 04):** The active tenant model and host-resolution
> rules are implemented in migration `003_tenancy.sql` and recorded in
> `docs/adr/0005-tenant-model-and-host-resolution.md`. Row-level-security
> policies are installed in migrations `016_rls.sql`, `017_rls_content.sql`,
> `018_rls_stage_d.sql`, `019_rls_enforce.sql`, `020_rls_stage_e_fixes.sql`, and
> `021_rls_stage_e_public_visibility.sql` and are enforced locally with a
> non-owner runtime role; TLS automation, invitations, deletion/retention, and
> the Wiki workspace UI are not
> implemented yet.

## 1. Tenant model

A Wiki is a tenant with:
- immutable `id`;
- unique `slug`;
- lifecycle status;
- visibility (`public`, `unlisted`, `private`);
- owner and membership;
- independent settings and theme;
- verified host/domain bindings;
- content and moderation policy.

The platform is not itself a Wiki tenant. Portal content and platform administration have separate authorization scopes.

## 2. Isolation strategy

Use a shared PostgreSQL cluster and shared schema initially, with explicit `wiki_id` on every Wiki-owned row. Apply layered controls:

1. Tenant context derived server-side from verified hostname/domain mapping.
2. Authorization policy checks tenant membership and resource ownership.
3. Repository methods require tenant context for tenant-owned data.
4. PostgreSQL Row-Level Security as defense in depth where operationally compatible.
5. Search queries include tenant and visibility filters.
6. Cache keys include tenant, locale, visibility class, and relevant version.
7. Object storage keys and signed URLs are tenant-scoped.
8. Background jobs include tenant ID and re-check permissions/status.
9. Audit records capture actor, tenant, action, target, reason, and correlation ID.

Never rely only on a frontend filter or a caller-provided `wiki_id`.

## 3. Tenant isolation tests

For every tenant-scoped resource, test:
- tenant A user cannot read tenant B resource;
- tenant A user cannot update/delete tenant B resource;
- guessed IDs do not bypass authorization;
- cache cannot return another tenant's object;
- search cannot reveal private or other-tenant documents;
- media URL cannot expose private tenant files;
- job retries cannot execute against a changed tenant state;
- export endpoints remain tenant-bounded.

## 4. Host resolution

- `kuroha.org` and approved platform hosts resolve to portal context.
- `{slug}.kuroha.org` resolves only when the slug is reserved and active.
- custom domains resolve only after ownership verification and activation.
- unknown, suspended, pending, or unverified hosts fail closed.
- Host header is untrusted until matched against a normalized verified domain record.
- Prevent subdomain takeover by checking domain ownership and removing stale mappings safely.

## 5. Domain lifecycle

1. Owner enters domain.
2. Platform creates a verification challenge.
3. Owner adds required DNS record.
4. Worker verifies DNS ownership.
5. Domain is marked verified.
6. TLS certificate provisioning is requested.
7. Host mapping becomes active only after certificate readiness and health checks.
8. Removal invalidates mapping and certificate lifecycle safely.

Do not promise instant DNS propagation. Display verification state and actionable diagnostics.

## 6. Slugs and reserved names

Reserve system names such as `www`, `api`, `admin`, `auth`, `static`, `assets`, `mail`, `support`, `status`, and future infrastructure hosts. Slug changes require redirects, canonical updates, and collision checks.

## 7. Tenant lifecycle

`draft → active → suspended → archived → deletion_pending → deleted`

Transitions require permissions and audit events. Suspension must block public reads and writes according to policy while preserving evidence and recovery capability. Deletion must follow retention and legal-hold policy.
