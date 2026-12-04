# ADR 0002: pnpm workspace repository shape

- **Status:** Accepted
- **Date:** 2026-12-04
- **Owners:** Project owner
- **Related:** `docs/03_SYSTEM_ARCHITECTURE.md`, `docs/12_OPERATIONS_AND_DEPLOYMENT.md`

## Context

Stage 01 needs a repository layout that supports three applications and shared
code without introducing packages that have no consumer yet. The audit found
no existing application code, so the layout can be chosen deliberately rather
than adapted from an inherited structure.

The owner selected pnpm as the package manager and approved exact dependency
pins. Node.js 26.13.0 is the development baseline. The repository is private
and has no license file yet; licensing is a separate owner decision.

## Decision

The workspace uses pnpm with the following top-level layout:

```text
apps/
  web/        Next.js portal and presentation
  api/        NestJS HTTP API
  worker/     background worker
packages/
  config/     brand and navigation constants
  contracts/  Zod schemas and shared types
  ui/         design tokens and React primitives
docs/         product, architecture, ADRs, reports
.github/      CI workflow
```

Rules:

- Applications may depend on packages. Packages must not import from
  applications.
- `packages/ui` is consumed as TypeScript source by Next.js through
  `transpilePackages`. It has no build step in Stage 01.
- `packages/config` and `packages/contracts` compile to `dist` for Node
  consumers. Their source is also mapped in Vitest and Jest tests so tests do
  not require a prior build.
- `apps/web` does not import server-only code from `apps/api` or `apps/worker`.
- Future packages such as `packages/domain`, `packages/db`, and
  `packages/infrastructure` are not created until a stage has a concrete
  consumer. Empty architecture packages are not added speculatively.
- All dependency versions are exact. `pnpm-lock.yaml` is committed. Peer
  dependency resolution is strict.
- Root scripts orchestrate lint, typecheck, unit tests, build, and end-to-end
  tests. CI runs the same commands.

## Consequences

### Positive

- Shared code has a clear home without turning every folder into a package.
- The API and worker can consume compiled contracts while the web app consumes
  UI source directly.
- Exact pins and a committed lockfile make builds reproducible.
- Future packages are added only when a stage needs them.

### Negative

- The workspace has more configuration than a single-package repository.
- `packages/config` and `packages/contracts` must be built before Node
  consumers run; root `predev`, `pretypecheck`, and `pretest:e2e` scripts handle
  this.
- `packages/ui` being source-only means consumers must transpile it. This is
  explicit in `apps/web/next.config.ts`.

## Alternatives considered

- **npm workspaces.** Viable, but the owner selected pnpm and its strict
  peer/build controls.
- **A single package with folders.** Rejected: it would not enforce dependency
  direction between web, API, worker, and shared code.
- **Creating all proposed packages up front.** Rejected: empty packages add
  maintenance and imply boundaries that have not been exercised.

## Follow-up

- Add `packages/domain` when domain rules have more than one consumer.
- Add `packages/db` when persistence is introduced and the migration strategy
  is approved.
- Add deployment infrastructure only when a hosting decision is approved.
