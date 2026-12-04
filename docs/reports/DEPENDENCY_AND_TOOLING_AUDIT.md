# KUROHA — Dependency and Tooling Audit

**Stage:** 00 — Repository and Architecture Audit  
**Date:** 2026-12-04  
**Mode:** Read-only. No package was installed, updated, or removed.  
**Classification legend:** `VERIFIED` / `INFERRED` / `UNKNOWN`

---

## 1. Scope and method

1. Searched recursively for manifests, lockfiles, package-manager pins, framework configs, and dependency directories.
2. Inventoried the installed local toolchain with version commands.
3. Queried the public npm registry for current `latest` versions, licenses, engines, peer dependencies, and dist-tags of candidate packages.
4. Checked peer-range compatibility between the candidates.
5. Did **not** install anything, so no package-level vulnerability scan, license scan, or SBOM was possible.

**Result:** the repository has **zero declared dependencies and zero installed project dependencies**. There is no `node_modules`, no manifest, and no lockfile. Dependency risk is therefore entirely prospective.

---

## 2. Current dependency state

| Item | Status | Class |
|---|---|---|
| `package.json` anywhere in the tree | Absent | VERIFIED |
| Lockfile (`pnpm-lock.yaml`, `package-lock.json`, `yarn.lock`, `bun.lock`) | Absent | VERIFIED |
| `node_modules` | Absent | VERIFIED |
| `packageManager` field / Corepack pin | Absent | VERIFIED |
| `.nvmrc` / `.node-version` / `engines` | Absent | VERIFIED |
| Framework config (`next.config.*`, `nest-cli.json`) | Absent | VERIFIED |
| Dependency vulnerability scan | Not possible — nothing to scan | VERIFIED |
| License inventory / SBOM | Not possible — nothing to inventory | VERIFIED |
| Secret scan | No secret-bearing files found | VERIFIED |

**Consequence:** Stage 01 starts from a blank dependency graph. Every package added will be a new supply-chain decision; none can be justified as "already present".

---

## 3. Local toolchain

| Tool | Version / path | Status | Class |
|---|---|---|---|
| Node.js | `v26.13.0` (`C:\Program Files\nodejs\node.exe`) | Installed | VERIFIED |
| npm | `11.20.0` | Installed | VERIFIED |
| pnpm | `12.16.1` (`C:\Users\sasha\AppData\Roaming\npm\pnpm.ps1`) | Installed | VERIFIED |
| Yarn | — | Not found | VERIFIED |
| Bun | — | Not found | VERIFIED |
| Git | `2.56.0.windows.4` | Installed | VERIFIED |
| Docker CLI | `29.9.3`, build `5457199` | Installed | VERIFIED |
| Docker daemon | `failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine` | **Not running** | VERIFIED |
| PostgreSQL client (`psql`) | — | Not found | VERIFIED |
| Redis (`redis-server`) | — | Not found | VERIFIED |
| Python | `3.13.15` | Installed | VERIFIED |
| Java | `21.0.13.21-hotspot` | Installed | VERIFIED |
| .NET | Installed | Installed | VERIFIED |
| OS | Windows (`win32`) | — | VERIFIED |

**Implications for Stage 01:** no database or Redis is needed for the foundation stage. For Stage 03/04, either Docker Desktop must be started or PostgreSQL must be installed; that is an environment decision, not a repository change.

---

## 4. Registry snapshot (2026-12-04)

The following is a point-in-time snapshot of `registry.npmjs.org`. Versions will drift; the report records what was observed, not a permanent recommendation to track `latest`.

### 4.1 Core runtime and build

| Package | `latest` | License | Engines / peer notes | Class |
|---|---|---|---|---|
| `next` | 16.5.0 | MIT | Node `>=20.9.0`; peer React `^18.2 \|\| ^19` | VERIFIED |
| `react` | 19.3.1 | MIT | — | VERIFIED |
| `react-dom` | 19.3.1 | MIT | — | VERIFIED |
| `typescript` | **7.0.2** | Apache-2.0 | Latest 6.x is `6.0.3`; see conflict §5.1 | VERIFIED |
| `eslint` | **10.16.0** | MIT | Latest 9.x is `9.39.5`; see conflict §5.2 | VERIFIED |
| `eslint-config-next` | 16.5.0 | MIT | Peer `eslint >=9.0.0`, `typescript >=4.8.4 <6.1.0` | VERIFIED |
| `@typescript-eslint/parser` | 8.74.0 | MIT | Peer `eslint ^8.57 \|\| ^9 \|\| ^10`, `typescript >=4.8.4 <6.1.0` | VERIFIED |
| `@typescript-eslint/eslint-plugin` | 8.74.0 | MIT | Same TypeScript `<6.1.0` constraint | VERIFIED |
| `eslint-plugin-react-hooks` | 7.1.1 | MIT | Peer ESLint up to `^10.0.0` | VERIFIED |
| `eslint-plugin-jsx-a11y` | 6.10.2 | MIT | Peer ESLint `^3 … ^9` only — **not 10** | VERIFIED |
| `prettier` | 3.10.2 | MIT | — | VERIFIED |
| `tailwindcss` | 4.3.5 | MIT | CSS-first configuration | VERIFIED |
| `@tailwindcss/postcss` | 4.3.5 | MIT | — | VERIFIED |
| `vitest` | 5.1.2 | MIT | Node `^22.12 \|\| ^24 \|\| >=26` | VERIFIED |
| `@playwright/test` | 1.65.2 | Apache-2.0 | Node `>=20` | VERIFIED |
| `@testing-library/react` | 16.3.3 | MIT | Node `>=18` | VERIFIED |

### 4.2 Data, auth, validation

| Package | `latest` | License | Notes | Class |
|---|---|---|---|---|
| `prisma` (CLI) | **8.0.0-rc.39** | Apache-2.0 | `latest` dist-tag points to a **release candidate**; `prev` is 7.10.1 | VERIFIED |
| `@prisma/client` | 7.10.1 | Apache-2.0 | Stable 7.x; Node `^20.19 \|\| ^22.12 \|\| >=24` | VERIFIED |
| `zod` | 4.6.7 | MIT | — | VERIFIED |
| `better-auth` | 1.7.29 | MIT | Stable 1.x | VERIFIED |
| `next-auth` | 4.24.15 | ISC | v5 is `5.0.0-beta.32` (beta channel) | VERIFIED |
| `@node-rs/argon2` | 2.2.2 | MIT | Prebuilt native bindings | VERIFIED |
| `argon2` | 0.45.2 | MIT | Node-gyp build path | VERIFIED |
| `otplib` | 13.6.0 | MIT | TOTP/HOTP | VERIFIED |
| `pg` | 8.23.1 | MIT | PostgreSQL driver | VERIFIED |
| `postgres` | 4.2.0 | Unlicense | Alternative driver; license policy review needed | VERIFIED |
| `pg-boss` | 12.41.0 | MIT | Postgres-backed queue; Node `>=22.12` | VERIFIED |
| `bullmq` | 6.7.12 | MIT | Requires Redis | VERIFIED |
| `ioredis` | 6.1.1 | MIT | Requires Redis | VERIFIED |

### 4.3 Media, content, UI, observability

| Package | `latest` | License | Notes | Class |
|---|---|---|---|---|
| `@aws-sdk/client-s3` | 3.1184.0 | Apache-2.0 | S3-compatible storage | VERIFIED |
| `sharp` | 0.35.6 | Apache-2.0 | Image processing | VERIFIED |
| `unified` | 11.0.5 | MIT | Markdown pipeline | VERIFIED |
| `remark-parse` | 11.0.0 | MIT | — | VERIFIED |
| `remark-rehype` | 11.1.2 | MIT | — | VERIFIED |
| `rehype-sanitize` | 6.0.0 | MIT | Allowlist sanitizer | VERIFIED |
| `rehype-stringify` | 10.0.1 | MIT | — | VERIFIED |
| `lucide-react` | 1.87.0 | ISC | Major version 1.x | VERIFIED |
| `@radix-ui/react-dialog` | 1.3.1 | MIT | Accessible primitive | VERIFIED |
| `class-variance-authority` | 0.7.1 | Apache-2.0 | Variant API | VERIFIED |
| `clsx` | 2.1.1 | MIT | — | VERIFIED |
| `tailwind-merge` | 3.7.3 | MIT | — | VERIFIED |
| `cmdk` | 1.1.1 | MIT | Command palette | VERIFIED |
| `sonner` | 2.0.8 | MIT | Toasts | VERIFIED |
| `react-hook-form` | 7.92.0 | MIT | Forms | VERIFIED |
| `@hookform/resolvers` | 7.0.10 | MIT | — | VERIFIED |
| `next-intl` | 4.16.3 | MIT | i18n | VERIFIED |
| `pino` | 10.4.0 | MIT | Structured logs | VERIFIED |
| `@opentelemetry/api` | 1.10.0 | Apache-2.0 | Tracing API | VERIFIED |
| `@sentry/nextjs` | 11.23.0 | MIT | Error monitoring | VERIFIED |
| `@opensearch-project/opensearch` | 3.10.0 | Apache-2.0 | Search client; defer | VERIFIED |
| `date-fns` | 4.4.0 | MIT | Date utilities | VERIFIED |
| `nanoid` | 6.0.2 | MIT | ID generation | VERIFIED |

---

## 5. Critical dependency findings

### 5.1 `typescript@latest` (7.0.2) is outside the supported peer range of the Next lint stack — HIGH

**Evidence (npm registry metadata):**

- `eslint-config-next@16.5.0` → `peerDependencies.typescript = ">=4.8.4 <6.1.0"`
- `@typescript-eslint/parser@8.74.0` → `peerDependencies.typescript = ">=4.8.4 <6.1.0"`
- `@typescript-eslint/eslint-plugin@8.74.0` → same
- `typescript` dist-tag `latest` → `7.0.2`; latest 6.x → `6.0.3`

**Impact:** a naive `pnpm add -D typescript@latest` produces an unsupported combination with `eslint-config-next` and `typescript-eslint`. It may install with peer warnings, but lint/type-aware rules are not validated against TS 7 by those packages.

**Recommendation:** pin `typescript@6.0.3` for Stage 01, re-evaluate when `eslint-config-next` and `typescript-eslint` declare TS 7 support. Do not adopt TS 7 on the basis of the `latest` tag alone.

**Class:** VERIFIED.

### 5.2 `eslint@latest` (10.16.0) is outside the peer range of `eslint-plugin-jsx-a11y` — HIGH

**Evidence:**

- `eslint-plugin-jsx-a11y@6.10.2` → `peerDependencies.eslint = "^3 || ^4 || ^5 || ^6 || ^7 || ^8 || ^9"`
- `eslint@latest` → `10.16.0`; latest 9.x → `9.39.5`
- `eslint-config-next@16.5.0` accepts `eslint >=9.0.0`, so 9.39.5 is valid.

**Impact:** ESLint 10 plus the current jsx-a11y plugin is an unsupported peer combination.

**Recommendation:** pin `eslint@9.39.5` until `eslint-plugin-jsx-a11y` publishes ESLint 10 support, or explicitly drop that plugin and document the accessibility-lint gap. Do not silently ignore the peer warning.

**Class:** VERIFIED.

### 5.3 The `prisma` CLI `latest` dist-tag points to an 8.0 release candidate — CRITICAL tooling trap

**Evidence:**

- `prisma` dist-tags: `latest = 8.0.0-rc.39`, `next = 8.0.0-rc.40`, `prev = 7.10.1`
- `@prisma/client` dist-tags: `latest = 7.10.1`
- `prisma@7.10.1` and `@prisma/client@7.10.1` both exist and declare Node `^20.19 || ^22.12 || >=24.0`

**Impact:** installing `prisma` and `@prisma/client` both with `@latest` yields a **CLI 8 RC + client 7 stable** mismatch. Prisma requires matching CLI/client versions; generated client and migration engine behavior may diverge.

**Recommendation:** pin both packages to the same exact stable version (`7.10.1` at audit time), commit the lockfile, and configure dependency automation to ignore prerelease dist-tags. Revisit Prisma 8 only after GA and a migration test.

**Class:** VERIFIED.

### 5.4 `next-auth@latest` is v4; v5 is still beta — DECISION REQUIRED

**Evidence:** `next-auth` dist-tags: `latest = 4.24.15`, `beta = 5.0.0-beta.32`. `better-auth` is `1.7.29` stable.

**Impact:** choosing Auth.js v5 means adopting a beta auth dependency for an enterprise security boundary. Choosing NextAuth v4 means adopting the previous-generation API. Better Auth is an alternative stable option but is a younger project with a different security review surface.

**Recommendation:** do not select an auth library in Stage 01. Decide in Stage 03 after a written comparison of Better Auth 1.7.x, Auth.js v5 beta, and a minimal first-party session implementation. If local password auth is required, use `@node-rs/argon2` (prebuilt, avoids Windows node-gyp) or a maintained identity provider.

**Class:** VERIFIED (versions) / decision pending.

### 5.5 Tailwind 4 uses CSS-first configuration, while the UX spec references a Tailwind config file — MEDIUM

**Evidence:** `tailwindcss@4.3.5`; `docs/09_UI_UX_SPECIFICATION.md` line 64 says “Use project-wide breakpoints from Tailwind configuration.”

**Impact:** Tailwind 4 does not require (and by default does not generate) `tailwind.config.js`; tokens and breakpoints live in CSS via `@theme`. The documentation should be updated to name the actual mechanism, otherwise Stage 01 will produce a config file that the toolchain ignores.

**Recommendation:** define breakpoints and design tokens in a single CSS `@theme` layer (or an explicit config if the team chooses the compatibility path), and update `docs/09` in Stage 01.

**Class:** VERIFIED (package behavior is documented by the package; exact project setup to be proven in Stage 01).

### 5.6 Docker is installed but the daemon is not running — MEDIUM (environment)

**Evidence:** `docker --version` succeeds (`29.9.3`); `docker info` fails with `failed to connect to the docker API at npipe:////./pipe/dockerDesktopLinuxEngine`.

**Impact:** container-based local Postgres/Redis and reproducible builds cannot be verified today. Stage 01 does not need them; Stage 03/04 will.

**Recommendation:** before Stage 04, start Docker Desktop or approve a native PostgreSQL installation. Record the choice in the local-development runbook.

**Class:** VERIFIED.

### 5.7 No PostgreSQL client or Redis server is installed — LOW (environment)

**Evidence:** `psql` and `redis-server` are not on `PATH`.

**Impact:** no local database or cache can be inspected or tested without new tooling. No data exists, so nothing is at risk.

**Recommendation:** provision PostgreSQL via Docker Compose or a native installer in Stage 04; do not add Redis unless a measured need appears (see §7).

**Class:** VERIFIED.

---

## 6. Peer-compatible candidate baseline for Stage 01

This is a **paper compatibility matrix**, not a tested installation. It is provided so Stage 01 does not repeat the `latest`-tag traps. Actual installation and build verification remain Stage 01 work.

| Package | Proposed pin | Reason |
|---|---|---|
| `next` | `16.5.0` | Current stable; Node 26 satisfies engines |
| `react` / `react-dom` | `19.3.1` | Matches Next 16 peer range |
| `typescript` | `6.0.3` | Highest version accepted by `eslint-config-next` and `typescript-eslint` (`<6.1.0`) |
| `eslint` | `9.39.5` | Highest version accepted by `eslint-plugin-jsx-a11y` (`^9`) |
| `eslint-config-next` | `16.5.0` | Matches Next |
| `@typescript-eslint/parser` / `eslint-plugin` | `8.74.0` | Supports ESLint 9; TS `<6.1.0` |
| `eslint-plugin-react-hooks` | `7.1.1` | Supports ESLint 9/10 |
| `eslint-plugin-jsx-a11y` | `6.10.2` | Accessibility lint; caps ESLint at 9 |
| `prettier` | `3.10.2` | Formatting |
| `tailwindcss` / `@tailwindcss/postcss` | `4.3.5` | Design tokens |
| `vitest` | `5.1.2` | Node 26 supported |
| `@testing-library/react` | `16.3.3` | Component tests |
| `@playwright/test` | `1.65.2` | E2E |
| `zod` | `4.6.7` | Runtime validation |
| `prisma` / `@prisma/client` | `7.10.1` **exact, both** | Avoid the 8.0 RC `latest` tag |
| `lucide-react` | `1.87.0` | Icons |
| `@radix-ui/react-dialog` | `1.3.1` | Accessible dialog primitive (add others as needed) |
| `clsx` / `tailwind-merge` / `class-variance-authority` | `2.1.1` / `3.7.3` / `0.7.1` | Component styling utilities |

Packages not needed in Stage 01: Prisma, auth, S3, Sharp, OpenSearch, BullMQ/Redis, Sentry/OTel. Add them only in the stage that uses them.

---

## 7. Queue and search recommendations

### 7.1 Queue

- `pg-boss@12.41.0` uses PostgreSQL and adds no new infrastructure. It fits the “modular monolith first” rule and the existing requirement that PostgreSQL is the source of truth.
- `bullmq@6.7.12` + `ioredis@6.1.1` require Redis. Redis is useful for cache/rate limits later, but it is a second stateful dependency to operate, back up, and secure.
- **Recommendation:** start with a Postgres-backed queue (pg-boss or a first-party `outbox` + `SKIP LOCKED` worker) in Stage 07/10. Introduce Redis only when a measured latency or rate-limit need justifies it.

### 7.2 Search

- `@opensearch-project/opensearch@3.10.0` is available, but OpenSearch is a large operational dependency.
- PostgreSQL full-text search (`tsvector` + GIN) can serve portal and Wiki-scoped search at early scale, provided tenant/visibility filters are applied in SQL and results are re-authorized.
- **Recommendation:** define a `SearchPort` interface in the domain layer; implement Postgres FTS first; add OpenSearch only when relevance, faceting, or volume measurements justify it. Never let either implementation authorize access.

**Class:** INFERRED (architecture recommendation), based on verified package facts and documented requirements.

---

## 8. Dependency policy proposal (for owner approval)

1. **Exact pins, no ranges** for applications: `save-exact=true`; commit the lockfile; CI uses `--frozen-lockfile`.
2. **No prerelease dist-tags**: reject versions containing `-rc`, `-beta`, `-canary`, `-dev`, `-next` unless an ADR explicitly approves a time-boxed exception.
3. **Peer-range gate in CI**: `pnpm install --strict-peer-dependencies` (or equivalent) must fail on unmet peers. The TS 7 / ESLint 10 traps above must be caught mechanically, not by memory.
4. **License allowlist**: MIT, Apache-2.0, ISC, BSD-2-Clause, BSD-3-Clause, 0BSD. Review `Unlicense`/public-domain and any copyleft (GPL/AGPL/SSPL) explicitly. No copyleft in the proprietary core without legal approval.
5. **Vulnerability scanning**: `pnpm audit --prod` in CI plus a second scanner (OSV/GitHub Dependabot) to avoid single-source blind spots. Fail on high/critical with an approved exception path.
6. **Update cadence**: Renovate or Dependabot, grouped by ecosystem, with a cooling-off period (e.g., 7 days) for new releases and a human-reviewed PR for majors.
7. **Lifecycle scripts**: pnpm blocks dependency build scripts by default; allowlist only reviewed packages (likely `prisma`, `@prisma/client`, `sharp`, `esbuild`) and record why.
8. **SBOM**: generate CycloneDX per release once a manifest exists; store with the build artifact.
9. **Provenance**: prefer packages published with npm provenance/signatures; verify registry integrity in CI.
10. **No new dependency without**: concrete use case, maintenance signal, license, security review, bundle/runtime cost, and an exit path.

---

## 9. Commands run and exact results

| Command | Result |
|---|---|
| `node --version` | `v26.13.0` |
| `npm --version` | `11.20.0` |
| `pnpm --version` | `12.16.1` |
| `git --version` | `git version 2.56.0.windows.4` |
| `docker --version` | `Docker version 29.9.3, build 5457199` |
| `docker info --format '{{.ServerVersion}}'` | Failed: cannot connect to `npipe:////./pipe/dockerDesktopLinuxEngine` |
| `python --version` | `Python 3.13.15` |
| `Get-Command psql` | Not found |
| `Get-Command redis-server` | Not found |
| `Get-Command yarn` / `bun` | Not found |
| npm registry HTTPS queries | Versions/licenses/peers recorded in §4–§5 |

### Commands deliberately not run

| Command | Reason |
|---|---|
| `npm install`, `pnpm install`, `pnpm add` | Prohibited by Stage 00; would create a dependency graph before approval |
| `npm audit`, `pnpm audit` | No manifest or lockfile exists |
| `next build`, `tsc`, `eslint`, `vitest`, `playwright` | No application, config, or tests exist |
| `docker build`, `docker compose up` | No Dockerfile; daemon not running |
| License scanner / SBOM generator | No dependencies to scan |
| `prisma migrate`, `prisma generate` | No schema; migrations prohibited |

**No test or build result is claimed.** The baseline is “not applicable — greenfield”.

---

## 10. Tooling findings register

| ID | Finding | Severity | Class | Recommendation |
|---|---|---|---|---|
| DEP-001 | No dependency manifest or lockfile exists; builds are not reproducible because there is nothing to reproduce yet. | Informational | VERIFIED | Create manifest + lockfile in Stage 01 |
| DEP-002 | `prisma` `latest` is an 8.0 RC while `@prisma/client` `latest` is 7.10.1. | Critical (tooling) | VERIFIED | Pin both to `7.10.1`; block prereleases |
| DEP-003 | `typescript@latest` 7.0.2 is outside `eslint-config-next` and `typescript-eslint` peer ranges (`<6.1.0`). | High | VERIFIED | Pin `6.0.3` until ecosystem catches up |
| DEP-004 | `eslint@latest` 10.16.0 is outside `eslint-plugin-jsx-a11y` peer range (`^9`). | High | VERIFIED | Pin `9.39.5` or drop the plugin explicitly |
| DEP-005 | No peer-dependency enforcement or lockfile policy exists. | High | VERIFIED | `strict-peer-dependencies` + frozen lockfile in CI |
| DEP-006 | No vulnerability scanning, license policy, SBOM, or dependency automation. | High | VERIFIED | Add in Stage 01 CI |
| DEP-007 | Docker daemon unavailable; no local Postgres/Redis. | Medium (environment) | VERIFIED | Decide local infra in Stage 04 |
| DEP-008 | Auth library choice is unresolved; `next-auth` v5 is beta. | High (security decision) | VERIFIED | Decide in Stage 03 with a written comparison |
| DEP-009 | Tailwind 4 CSS-first config conflicts with the wording in `docs/09`. | Medium | VERIFIED | Update docs and define tokens in `@theme` |
| DEP-010 | Node 26.13.0 is installed but not pinned by the repository. | Medium | VERIFIED | Add `engines` + `.nvmrc`/`packageManager` in Stage 01 |
| DEP-011 | No package manager is chosen; npm and pnpm are both available. | Low | VERIFIED | Recommend pnpm workspaces; owner approval |
| DEP-012 | No provenance/integrity policy for the supply chain. | Medium | INFERRED | Adopt policy in §8 |

---

## 11. Bottom line

- **Today:** zero dependencies, zero supply-chain exposure, zero reproducibility. The absence of dependencies is not a security achievement; it is an unstarted project.
- **The first real dependency decision is dangerous by default** because npm `latest` currently resolves to a TypeScript major that the Next lint stack does not support, an ESLint major that the accessibility plugin does not support, and a Prisma release candidate paired with a stable client.
- **Stage 01 must begin with a pinned, peer-checked, lockfile-backed manifest**, not with `latest`.
