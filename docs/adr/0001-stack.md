# ADR 0001: Web, API, and worker as separate deployable processes

- **Status:** Accepted
- **Date:** 2026-12-04
- **Owners:** Project owner
- **Related:** `docs/03_SYSTEM_ARCHITECTURE.md`, `docs/04_MULTI_TENANCY_AND_DOMAINS.md`, `docs/14_ROADMAP.md`

## Context

The Stage 00 audit recommended starting with a single Next.js application and
deferring a separate API until a measured need appeared. The project owner
selected a different shape for Stage 01: a Next.js web application, a NestJS
API, and a Node.js worker.

The platform is still a modular monolith. There is no measured justification
for independent services, independent databases, or a service mesh. The
separation below is about process boundaries and clear ownership, not about
distributed systems.

Stage 01 deliberately contains no authentication, database, tenancy, content,
search, or media implementation. Those concerns arrive in later stages.

## Decision

The repository contains three deployable processes:

1. **`apps/web`** — Next.js 16 App Router. Owns the public portal, responsive
   shell, theme, and presentation components. It must not connect directly to
   PostgreSQL or hold privileged credentials. Server-side data access will go
   through the API or through explicitly reviewed server-only modules.
2. **`apps/api`** — NestJS 11.2.12. Owns the `/api/v1` HTTP contract,
   validation, authorization, and eventually the system of record. It is the
   only process allowed to make privileged domain writes.
3. **`apps/worker`** — Node.js process. Owns background jobs, outbox
   processing, indexing, media post-processing, and scheduled work. It has no
   public HTTP listener.

The three processes share one repository, one lockfile, one release train, and
shared TypeScript packages. They do not have independent databases. A future
split requires measured operational evidence and a new ADR.

Shared packages:

- `packages/contracts` — Zod schemas and shared API/environment types.
- `packages/config` — brand and navigation constants.
- `packages/ui` — design tokens and accessible React primitives.

NestJS is pinned to **11.2.12**, not the current major 12.x. NestJS 12 is
ESM-only and did not work with the CommonJS/`ts-jest` setup used for the API at
this stage. Revisit the major upgrade when the test and build tooling supports
it without weakening the quality gates.

## Consequences

### Positive

- The web, API, and worker have explicit responsibilities before features make
  the boundaries expensive to change.
- The API can enforce validation and authorization centrally when identity and
  tenancy arrive.
- Background work cannot accidentally run inside a request handler.
- Shared contracts reduce drift between the web app, API, and worker.

### Negative

- Three processes are more operational work than one Next.js app.
- Local development needs three terminals or the root `pnpm dev` orchestrator.
- The API and worker add build and test surface before they have production
  features.
- The NestJS 11 pin is a temporary compatibility decision, not a permanent
  version preference.

## Alternatives considered

- **Single Next.js application (Stage 00 recommendation).** Rejected by the
  owner in favour of explicit web/API/worker boundaries.
- **Microservices with independent databases.** Rejected: no measured need,
  and it would make tenant isolation and transactions harder at this stage.
- **Serverless-only functions.** Deferred. The owner selected a Node host for
  the initial architecture; this can be revisited when deployment is designed.

## Follow-up

- Stage 02 builds the portal experience on top of this shell.
- Identity and persistence arrive in later stages; the API remains the only
  privileged writer.
- Re-evaluate NestJS 12 when its ESM-only distribution can be tested cleanly
  with the chosen runner, or when the API moves to an ESM-native test setup.
