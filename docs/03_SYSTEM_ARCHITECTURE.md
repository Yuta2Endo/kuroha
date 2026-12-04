# 03 — System Architecture

> **Implementation note (Stage 03):** The repository currently uses a pnpm
> workspace with Next.js web, NestJS API, and a Node worker. PostgreSQL schema is
> managed with hand-written SQL migrations and `pg`, not Prisma. Better Auth is
> hosted by the web application; the API validates sessions through Better Auth.
> Redis, BullMQ, OpenSearch, and S3 remain target architecture, not current
> dependencies. See `docs/adr/0001-stack.md`, `docs/adr/0002-repository-shape.md`,
> and `docs/adr/0004-better-auth-and-resend.md`.

## 1. Architectural strategy

Use a **modular monolith first**, with explicit module boundaries and asynchronous job contracts. This reduces initial operational complexity while preserving future service extraction paths. Do not split into microservices until a module has independent scaling, reliability, team ownership, or deployment needs demonstrated by measurements.

## 2. Proposed stack

| Concern | Preferred technology | Notes |
|---|---|---|
| Web application | Next.js + React + TypeScript | Server rendering for public SEO pages; client UI where interactive |
| Styling | Tailwind CSS | Tokens and semantic component variants |
| UI primitives | shadcn/ui + accessible primitives | Audit before adding duplicates |
| Icons | Lucide | Outline and Filled usage rules |
| Backend | NestJS + TypeScript | Modular API and workers |
| API | REST + OpenAPI | Versioned public contract |
| Database | PostgreSQL | Tenant-aware relational data |
| ORM | Prisma | Migrations reviewed and tested |
| Cache / queue | Redis + BullMQ | Cache is never authorization source |
| Search | OpenSearch | Tenant and visibility filters enforced server-side |
| Object storage | S3-compatible | Private-by-default upload lifecycle |
| Edge | Cloudflare or equivalent | DNS, CDN, WAF, TLS, rate limits |
| Observability | OpenTelemetry-compatible stack | Logs, metrics, traces |
| Tests | Vitest/Jest + Playwright | Final choice after repository audit |
| Containers | Docker | Reproducible local and production environments |

Versions must be selected during Stage 00/01 by checking current stable releases, compatibility, security advisories, and licenses.

## 3. Logical modules

- IdentityModule: accounts, credentials/identity provider integration, sessions.
- AuthorizationModule: roles, permissions, policy evaluation.
- TenantModule: Wiki lifecycle, tenant context, settings.
- DomainModule: host resolution, DNS verification, certificates.
- ContentModule: pages, revisions, categories, tags, namespaces.
- EditorModule: parsing, sanitization, media references.
- MediaModule: upload, scan, transform, delivery.
- SearchModule: indexing, querying, ranking.
- CommunityModule: discussions, comments, notifications.
- ModerationModule: reports, queues, enforcement.
- DiscoveryModule: portal feeds and recommendations.
- AuditModule: security and administrative audit trail.
- AnalyticsModule: privacy-aware product analytics.
- PlatformAdminModule: operations and support tools.

Modules communicate through typed application services and domain events. Avoid direct cross-module database writes.

## 4. Request flow

1. Edge validates TLS and applies coarse rate limits.
2. Host resolver maps hostname to a verified platform or Wiki domain.
3. Authentication resolves the user/session.
4. Tenant context is derived from the verified host and route.
5. Authorization evaluates user, tenant, resource, action, and policy.
6. Application service executes the operation.
7. Database transaction writes domain state and outbox event.
8. Worker processes indexing, notifications, and media tasks.
9. Response includes safe cache directives and correlation ID.

## 5. Data and consistency

- PostgreSQL is the source of truth for users, tenants, permissions, pages, revisions, and moderation state.
- Search index is a derived projection; never use search results alone to authorize access.
- Redis is disposable acceleration/state coordination, not durable truth for content.
- Object storage holds media blobs; database stores ownership, tenant, metadata, checksum, and lifecycle state.
- Use transactional outbox for reliable event publication.
- Use idempotency keys for retryable write operations.
- Background jobs must carry tenant ID and revalidate tenant/resource state before acting.

## 6. Future service extraction candidates

Search/indexing, media processing, notifications, analytics, and domain provisioning are likely extraction candidates. Extraction requires stable contracts, observability, failure handling, and independent operational ownership.

## 7. Repository structure proposal

Adapt to existing repository; do not overwrite a working structure without audit.

```text
apps/
  web/                 # Next.js portal and Wiki rendering
  api/                 # NestJS API
  worker/              # background jobs
packages/
  ui/                  # shared accessible components
  design-tokens/       # semantic tokens
  contracts/           # API schemas and shared DTOs
  config/              # lint, tsconfig, tooling
  domain/              # shared domain primitives only
docs/
  ...
infrastructure/
  docker/
  ci/
  observability/
```

A monorepo is preferred if the team and tooling benefit from shared contracts; confirm after Stage 00 rather than forcing it.
