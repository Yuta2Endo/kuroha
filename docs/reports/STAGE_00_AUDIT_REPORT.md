# KUROHA — Stage 00 Audit Report

**Stage:** 00 — Repository and Architecture Audit  
**Date:** 2026-12-04  
**Status:** COMPLETE — read-only audit; **Stage 01 not started**  
**Auditor:** OpenCode  
**Repository:** `G:\Developing\kuroha` (local, not a git repository)  
**Remote:** `https://github.com/Yuta2Endo/kuroha` (public, `main`, 1 commit)  
**Mode:** No code edits, dependency installation, schema/migration changes, DNS/cloud changes, commits, pushes, deployments, or production mutations.

---

## 1. Executive summary

KUROHA is a **documentation-only, greenfield repository**. At audit start it contained 21 files: 19 specification documents, `README.md`, and `manifest.json` (62,865 bytes, 1,532 lines). There is **no application source code, package manifest, lockfile, database schema, migration, test, CI workflow, container file, environment example, or deployment script**.

The local directory is **not a git repository**. The GitHub remote contains a single 8-byte `README.md` (`# kuroha`) and one commit. The specification set is therefore **unversioned and not backed up remotely**.

The domain `kuroha.org` is active on Cloudflare, with apex and `www` returning **HTTP 521** (origin unreachable). Email routing, SPF, and DMARC `p=reject` are configured. No wildcard DNS exists. The Cloudflare account, origin, and intended production state are **unknown** and must be confirmed by the owner; nothing was changed.

**Verdict:** there is no implementation to preserve, refactor, or migrate. Stage 01 is a true foundation build. The audit gate can be approved, but **Stage 01 must not start until the owner resolves the blocking decisions in §15**, especially repository visibility, stack shape, hosting target, and license.

### Maturity scorecard

| Area | Target | Actual | Readiness |
|---|---|---|---|
| Product specification | Complete | 19 documents, internally coherent | High |
| Version control | All docs/code in git | Local not a repo; remote has 1 README | None |
| Application | Next.js portal + Wiki | Absent | 0% |
| API | REST/OpenAPI | Absent | 0% |
| Database | PostgreSQL + Prisma | Absent | 0% |
| Authentication | Accounts, sessions, MFA | Absent | 0% |
| Authorization | Deny-by-default, tenant-scoped | Absent | 0% |
| Multi-tenancy | Host-derived isolation + tests | Absent | 0% |
| Content/editor | Revisions, sanitization | Absent | 0% |
| Search | Tenant-aware search | Absent | 0% |
| Media | Private upload/delivery | Absent | 0% |
| CI/CD | 11-step pipeline | Absent | 0% |
| Tests | Unit/integration/API/E2E/security | Absent | 0% |
| Observability | Logs/metrics/traces/alerts | Absent | 0% |
| Domain/infrastructure | Working production origin | Cloudflare zone live, 521 origin | Partial / unknown |

---

## 2. Report index

| Report | Contents |
|---|---|
| `docs/reports/REPOSITORY_INVENTORY.md` | Exact file/hash inventory, git/GitHub state, external DNS/HTTP evidence |
| `docs/reports/ARCHITECTURE_GAP_ANALYSIS.md` | 32-FR and 10-NFR traceability, module/data/API/design gaps, risk register, recommended architecture, Stage 01 plan |
| `docs/reports/SECURITY_AND_TENANCY_AUDIT.md` | 30 security findings, auth/session review, tenancy design review, threat mapping, 24-test negative matrix, security gates |
| `docs/reports/DEPENDENCY_AND_TOOLING_AUDIT.md` | Local toolchain, npm registry snapshot, peer-version traps, dependency policy, candidate pins |
| `docs/reports/STAGE_00_AUDIT_REPORT.md` | This consolidated report |

---

## 3. Repository and branch state (task 1)

| Item | Value | Class |
|---|---|---|
| Repository root | `G:\Developing\kuroha` | VERIFIED |
| Local git repository | **No** — `fatal: not a git repository` | VERIFIED |
| Local branch / HEAD | None | VERIFIED |
| Local working tree | 21 pre-existing documentation files; no VCS (5 audit reports were added after the snapshot) | VERIFIED |
| Remote | `https://github.com/Yuta2Endo/kuroha` | VERIFIED |
| Remote branch | `main` | VERIFIED |
| Remote HEAD | `63ebd7a8e359bdd3d2a7f6cd7b75205df1da568d` | VERIFIED |
| Remote commit | 1 — `Initial commit`, 2026-12-03T21:29:56Z | VERIFIED |
| Remote files | 1 — `README.md`, 8 bytes, content `# kuroha` | VERIFIED |
| Remote tags / releases / environments | 0 / 0 / 0 | VERIFIED |
| Remote workflows | 0 | VERIFIED |
| `main` protected | `false` | VERIFIED |
| License | None (GitHub API `404`) | VERIFIED |
| Community health | 14% | VERIFIED |
| Branch-protection detail / webhooks | API `401` without authentication | UNKNOWN |

---

## 4. What was inspected (task 2)

Read in full:

- `README.md`, `manifest.json`.
- `docs/01_PRODUCT_REQUIREMENTS.md` through `docs/14_ROADMAP.md`.
- `docs/BRAND_ASSET_GUIDELINES.md`, `docs/DECISIONS_AND_OPEN_QUESTIONS.md`.
- `docs/opencode/MASTER_PROMPT.md`, `STAGE_00_AUDIT.md`, `STAGE_PROMPT_TEMPLATE.md`.

Searched recursively (including hidden files) for manifests, lockfiles, framework configs, source directories, Prisma schemas, migrations, tests, CI, Docker, environment files, secrets, licenses, assets, and infrastructure. None exist beyond the documentation.

External evidence gathered read-only:

- GitHub REST API: repository metadata, tree, commits, branches, workflows, releases, tags, environments, license, community profile.
- DNS for `kuroha.org`: NS, A/AAAA, MX, TXT (SPF/DMARC), wildcard probe.
- HTTP HEAD/GET for `https://kuroha.org` and `https://www.kuroha.org`.
- npm registry: versions, licenses, engines, peer dependencies, dist-tags for candidate packages.
- Local tool versions.

---

## 5. Inventory summary (tasks 3–4)

| Category | Count | Class |
|---|---:|---|
| Markdown documents | 20 | VERIFIED |
| JSON manifests | 1 | VERIFIED |
| Application source files | 0 | VERIFIED |
| Packages/modules | 0 | VERIFIED |
| Routes | 0 | VERIFIED |
| Database schemas | 0 | VERIFIED |
| Migrations | 0 | VERIFIED |
| Tests | 0 | VERIFIED |
| CI workflows | 0 | VERIFIED |
| Docker/deployment files | 0 | VERIFIED |
| Environment examples | 0 | VERIFIED |
| Brand/design assets | 0 | VERIFIED |
| Generated artifacts | 0 | VERIFIED |

**Current technologies:** none implemented. The only technology facts are the proposed stack in `docs/03` and the external Cloudflare DNS/email configuration.

**Proposed stack (not implemented):** Next.js + React + TypeScript, Tailwind, shadcn/ui + Radix, NestJS, REST/OpenAPI, PostgreSQL + Prisma, Redis + BullMQ, OpenSearch, S3-compatible storage, Cloudflare, OpenTelemetry, Vitest/Playwright, Docker.

---

## 6. Feature mapping (task 6)

All 32 functional requirements in `docs/01_PRODUCT_REQUIREMENTS.md` are **absent**:

| Group | Requirements | Implemented | Partial | Absent |
|---|---:|---:|---:|---:|
| Portal | 5 | 0 | 0 | 5 |
| Wiki lifecycle | 6 | 0 | 0 | 6 |
| Content | 7 | 0 | 0 | 7 |
| Identity/access | 5 | 0 | 0 | 5 |
| Community/moderation | 5 | 0 | 0 | 5 |
| Platform operations | 4 | 0 | 0 | 4 |
| **Total** | **32** | **0** | **0** | **32** |

All 10 non-functional requirements are also unimplemented; performance is unmeasurable because there is no deployment. The full matrix with evidence is in `ARCHITECTURE_GAP_ANALYSIS.md` §2–§3.

---

## 7. Stack fit (task 7)

There is no existing codebase to conflict with the proposal, so “fit” is a design question, not a migration question.

| Proposed choice | Assessment | Recommendation |
|---|---|---|
| Next.js + React + TS | Strong fit for SEO-heavy public Wiki pages | Keep; pin Next 16.5 / React 19.3 / TS 6.0.3 |
| Tailwind + Radix/shadcn | Good token/accessibility base | Keep Tailwind 4; use Radix selectively; build a small KUROHA layer |
| NestJS API | Adds a second runtime, duplicate auth/tenant context, more CI/deploy surface | **Defer**; start with Next.js Route Handlers + shared domain package |
| PostgreSQL + Prisma | Correct source of truth; Prisma does not model RLS/partial indexes, and composite FKs need explicit schema/raw SQL review | Keep; raw SQL for RLS, composite FKs, partial indexes |
| Redis + BullMQ | Premature second stateful service | **Defer**; Postgres outbox + `pg-boss`/`SKIP LOCKED` |
| OpenSearch | Operationally heavy before load exists | **Defer**; Postgres FTS behind a `SearchPort` |
| S3-compatible storage | Needed for media, not Stage 01 | Private bucket + tenant prefixes + signed URLs in Stage 07 |
| Cloudflare | Existing zone; 521 origin | Keep; choose Node host vs Workers before Stage 01 build |
| OpenTelemetry | Right direction, too early | Structured logs + correlation IDs in Stage 01; OTel/Sentry in Stage 10 |
| Docker | Reproducible environments | Add Compose for Postgres in Stage 04; daemon currently not running |

**Bottom line:** the proposed stack is viable, but building all of it before product validation would violate the “modular monolith first” rule. The audit recommends a **single Next.js app + worker + PostgreSQL** baseline, with explicit module boundaries and deferred infrastructure.

---

## 8. Tenancy and security posture (tasks 8–9)

No tenancy or auth implementation exists. The audit therefore reviews the **design** and records absent controls rather than active vulnerabilities.

### 8.1 Critical design gaps

1. **Host-derived tenant context is undefined in code.** No resolver, no normalization, no fail-closed behavior, no wildcard DNS. `docs/04` describes the right model; nothing enforces it.
2. **API contract conflicts with the tenancy rule.** `docs/06` uses `/wikis/{wikiId}/...`, while `docs/02` says never trust a client-supplied tenant ID. The binding rule must be written into the contract before any endpoint is built.
3. **Cross-tenant join tables.** `PageCategory(page_id, category_id)` and `PageTag(page_id, tag_id)` lack `wiki_id`, contradicting the “every tenant-owned row has `wiki_id`” invariant. A page can link to another Wiki’s category/tag without composite FKs.
4. **RLS is optional prose.** `docs/04` says RLS “where operationally compatible”; there is no DB role model, no `SET LOCAL` strategy, and no pooling analysis. Prisma + transaction-mode pooling can leak session settings if implemented incorrectly.
5. **Cookie scope across subdomains/custom domains is undefined.** A broad `Domain=.kuroha.org` cookie is vulnerable to subdomain cookie tossing. The platform needs a central auth exchange or strict host-only cookies.
6. **Domain verification cannot be represented.** `WikiDomain` has no verification token, timestamps, TLS state, or activation gate, so the lifecycle in `docs/04` cannot be built as written.
7. **Search/cache/media/job/export isolation is documented but unimplemented.** These are the most likely breach paths and need negative tests, not just filters.
8. **No MFA, audit trail, rate limiting, or backup/restore.** All are required by `docs/07`/`docs/12` and none exist.

### 8.2 External security observations

- **Positive:** no secrets found in the repository; DMARC `p=reject` is configured; email routing is on Cloudflare.
- **Risk:** `kuroha.org` returns 521 on apex and `www`; origin/account ownership is unknown. Do not change DNS or origin settings without a rollback plan.
- **Risk:** public GitHub repo, no license, `main` unprotected.
- **Unknown:** DKIM selector, CAA, DNSSEC, Cloudflare account security, GitHub account 2FA.

Full findings, threat mapping, and the 24-case negative test matrix are in `SECURITY_AND_TENANCY_AUDIT.md`.

---

## 9. CI/CD, deployment, backups, monitoring, rollback (task 10)

| Control | Actual | Class |
|---|---|---|
| CI pipeline | No workflows; GitHub `total_count: 0` | VERIFIED |
| Formatting/lint/typecheck | No configs or scripts | VERIFIED |
| Unit/integration/API/E2E tests | None | VERIFIED |
| Tenant-isolation tests | None | VERIFIED |
| Migration validation | No schema or migrations | VERIFIED |
| Dependency/secret/container scanning | None | VERIFIED |
| Preview/staging environment | None | VERIFIED |
| Production deployment | None from this repo; domain returns 521 | VERIFIED |
| Immutable artifacts / commit-SHA deploy | None | VERIFIED |
| Backups / PITR | No data, no configuration | VERIFIED |
| Restore evidence | None | VERIFIED |
| Monitoring/alerts | None | VERIFIED |
| Rollback plan | Not applicable yet; no deployment | VERIFIED |
| Runbooks | None | VERIFIED |

**Operational conclusion:** there is nothing to deploy, back up, monitor, or roll back. The only live operational asset is the Cloudflare zone/domain, which is in an unknown 521 state.

---

## 10. Test and build baseline (task 11)

**No application tests or build exist.** The baseline is “not applicable — greenfield”. No test result is invented.

### Commands executed and exact results

| Command | Result |
|---|---|
| `git rev-parse --show-toplevel` | `fatal: not a git repository (or any of the parent directories): .git` |
| `git status --porcelain=v1 -b` | Same fatal error |
| `git log -1` | Same fatal error |
| `git remote -v` | Same fatal error |
| `git ls-remote https://github.com/Yuta2Endo/kuroha` | `63ebd7a8e359bdd3d2a7f6cd7b75205df1da568d HEAD` / `refs/heads/main` |
| `node --version` | `v26.13.0` |
| `npm --version` | `11.20.0` |
| `pnpm --version` | `12.16.1` |
| `git --version` | `git version 2.56.0.windows.4` |
| `docker --version` | `Docker version 29.9.3, build 5457199` |
| `docker info` | Failed to connect to `npipe:////./pipe/dockerDesktopLinuxEngine` |
| `python --version` | `Python 3.13.15` |
| `Get-Command psql` / `redis-server` | Not found |
| GitHub API tree/commits/workflows | 1 file, 1 commit, 0 workflows |
| `Resolve-DnsName kuroha.org` | Cloudflare A/AAAA; NS `carl`/`phoenix.ns.cloudflare.com` |
| `Resolve-DnsName stage00-probe.kuroha.org` | NXDOMAIN (SOA) — no wildcard |
| `curl -I https://kuroha.org` | `HTTP/1.1 521`, `Server: cloudflare` |
| npm registry queries | Versions/licenses/peers recorded in the dependency report |

### Commands deliberately not run

- `npm install` / `pnpm install` — prohibited; would create a dependency graph.
- `npm audit` / `pnpm audit` — no manifest or lockfile.
- `next build`, `tsc`, `eslint`, `vitest`, `playwright` — no application or configs.
- `docker build` / `compose up` — no Dockerfile; daemon not running.
- `prisma migrate` / `generate` — no schema; migrations prohibited.

---

## 11. Findings summary (task 12)

Full registers: `REPOSITORY_INVENTORY.md` §8 (10 findings), `DEPENDENCY_AND_TOOLING_AUDIT.md` §10 (12 findings), `SECURITY_AND_TENANCY_AUDIT.md` §2 (30 findings), `ARCHITECTURE_GAP_ANALYSIS.md` §9 (12 documentation inconsistencies) and §10 (15 risks). The highest-impact items:

| # | Finding | Severity | Class | Action |
|---|---|---|---|---|
| 1 | No application code; 32/32 FRs absent | Informational (greenfield) | VERIFIED | Start Stage 01 foundation only |
| 2 | Docs unversioned; remote has only an 8-byte README | High | VERIFIED | Git init + commit docs with approval |
| 3 | `kuroha.org` returns 521; origin/account unknown | High | VERIFIED / UNKNOWN | Owner confirms ownership and intended origin; no changes |
| 4 | No CI, tests, dependency pinning, or security gates | High | VERIFIED | Stage 01 CI + lockfile + strict peers |
| 5 | No auth/authorization/tenant isolation | Critical (future) | VERIFIED | Design in Stage 03/04 before content |
| 6 | API `{wikiId}` vs host-derived tenant rule undefined | Critical (future) | VERIFIED | Bind path ID to host tenant or use host-scoped routes |
| 7 | `PageCategory`/`PageTag` lack `wiki_id` | High (future) | VERIFIED | Composite keys/FKs before migration |
| 8 | Cookie scope for subdomains/custom domains undefined | High (future) | VERIFIED | Central auth exchange or host-only cookies |
| 9 | npm `latest` traps: Prisma 8 RC + client 7; TS 7 vs lint `<6.1`; ESLint 10 vs jsx-a11y `^9` | High (tooling) | VERIFIED | Exact pins + strict peers |
| 10 | Public repo, no license, `main` unprotected | Medium | VERIFIED | Decide visibility/license; protect branch |
| 11 | 15 open product/technical questions unresolved | High (scope) | VERIFIED | Owner decisions before relevant stages |
| 12 | No brand assets; logo direction changed | Medium | VERIFIED | Approve placeholder or provide asset |

---

## 12. What already exists and must be preserved

1. **The 21 pre-existing documentation files** — the only product record. Hashes are recorded in `REPOSITORY_INVENTORY.md` §3. Do not delete, rewrite, or “modernize” them without a documentation task.
2. **Approved product decisions** in `README.md`, `manifest.json`, and `docs/DECISIONS_AND_OPEN_QUESTIONS.md`: KUROHA NOIR, Portal homepage, independent Wiki tenants, Enterprise scope, dark/light themes, Exo 2 + Inter, Lucide + custom SVG, `kuroha.org`, subdomain addressing.
3. **The GitHub repository** — do not force-push, rewrite, or delete `main`.
4. **The Cloudflare zone, DNS records, email routing, SPF/DMARC** — do not modify without explicit approval and a rollback plan.
5. **The absence of secrets** — keep it that way; never commit `.env` or credentials.
6. **The security requirements and threat model** in `docs/07` — these are sound and should drive implementation, not be watered down.

**No code, schema, test, or deployment exists to preserve.**

---

## 13. Recommended architecture

### 13.1 Shape

A **modular monolith with two deployables**:

```text
Cloudflare edge (existing zone)
        │
   apps/web  — Next.js 16 App Router: SSR portal/Wiki + /api/v1 Route Handlers
        │
   packages/domain — typed services, policies, tenant context
   packages/db     — Prisma schema + tenant-aware repositories + raw SQL (RLS/FKs)
   packages/ui     — design system and accessible primitives
   packages/contracts — Zod schemas + generated OpenAPI
        │
   PostgreSQL — source of truth, outbox, RLS, composite FKs
        │
   apps/worker — outbox, email, indexing, media jobs
```

**Why:** one auth/tenant context, one deployable for web+API in early stages, explicit module boundaries, a separate worker for jobs, and no premature Redis/OpenSearch/NestJS. If independent API consumers or team ownership appear, extract the API behind the same domain interfaces.

### 13.2 Non-negotiable design rules

- Tenant context is derived server-side from a verified host; never from a request body/query.
- Every tenant-owned row has `wiki_id`; every relation uses composite FKs.
- PostgreSQL is the source of truth; search/cache never authorize.
- Published revisions are immutable; restore creates a new revision.
- Article source is untrusted; server-side allowlist sanitizer; no raw HTML.
- Private media is private by default; signed URLs are short-lived and tenant-bound.
- Jobs carry tenant ID and revalidate state; exports are tenant-bounded.
- Audit events are append-only and redacted.
- No microservices, Redis, or OpenSearch until measurements justify them.

### 13.3 Hosting decision

Choose a **Node host** (Docker/Fly/Render/VPS) behind Cloudflare for the first build. It keeps Prisma, Sharp, and background jobs straightforward. A Cloudflare Workers-first deployment requires Prisma driver adapters/Hyperdrive and cannot run Sharp/native modules; that is a later, measured decision.

---

## 14. Proposed Stage 01 plan (not started)

**Goal:** foundation and design system only. No auth, database, tenancy, content, search, media, or deployment.

| # | Workstream | Key deliverables |
|---|---|---|
| 1 | VCS/governance | `git init`; `.gitignore`, `.editorconfig`, `.gitattributes`; license decision; README; ADR-0001 stack; branch-protection proposal |
| 2 | Tooling | pnpm workspace; `packageManager`/`engines`; `tsconfig.base.json`; ESLint 9 flat; Prettier; Vitest; Playwright; strict peers |
| 3 | Next.js shell | App Router; strict TS; portal route group; `error`/`not-found`/`loading`; security headers; Zod env validation |
| 4 | Design tokens | Dark/light CSS variables; Tailwind 4 `@theme`; Exo 2/Inter; no-FOUC theme toggle; reduced motion; contrast checks |
| 5 | Components | Button, Input, Textarea, Select, Checkbox, Switch, Card, Badge, Alert, Skeleton, Dialog, Dropdown, Tabs, Toast, Tooltip; keyboard/focus/loading/disabled states |
| 6 | Portal shell | Header, footer, hero, search shell, section placeholders; explicit demo-data mode; responsive 360/768/1280; skip link; no fabricated metrics |
| 7 | Tests/a11y | Token/theme unit tests; component tests; Playwright smoke; axe; keyboard navigation |
| 8 | Docs/CI | Stage 01 report; ADRs; local-dev runbook; GitHub Actions install/lint/typecheck/test/build/audit; no deploy |

**Acceptance:** clean install with frozen lockfile; lint/typecheck/test/build pass; Playwright smoke passes; axe no critical/serious; dark/light persists without FOUC; no overflow at 360 px; no secrets/raw HTML; CI green; report written.

**Rollback:** revert the stage commit(s); no data, DNS, or production state is touched.

Full file list and criteria: `ARCHITECTURE_GAP_ANALYSIS.md` §12.

---

## 15. Decisions requiring owner input

### Blocking Stage 01

| ID | Decision | Recommendation |
|---|---|---|
| D-01 | Initialize git locally and commit the docs? | Yes, after approval |
| D-02 | Keep the GitHub repo public or make it private before pushing docs? | Private until launch |
| D-03 | Stack shape: one Next.js app + worker (A) or web + NestJS API + worker (B)? | A |
| D-04 | Package manager: pnpm or npm? | pnpm |
| D-05 | Node version pin | 26.13.0 if Active LTS; otherwise latest LTS |
| D-06 | Code license | Proprietary/all-rights-reserved until a deliberate decision |
| D-07 | Hosting target: Node host or Cloudflare Workers? | Node host first |
| D-08 | Logo/brand asset for the shell | Text wordmark placeholder until approved |

### Shape later stages

| ID | Decision | Needed by |
|---|---|---|
| D-09 | Auth provider: Better Auth vs Auth.js v5 beta vs first-party vs managed OIDC | Stage 03 |
| D-10 | Content format: controlled Markdown vs structured blocks | Stage 06 |
| D-11 | Approve Postgres-first search/queue; defer OpenSearch/Redis | Stage 07/10 |
| D-12 | Cloudflare account ownership and 521 origin intent | Stage 04 |
| D-13 | Initial locales/fallback | Stage 02 |
| D-14 | Visibility semantics (public/unlisted/private) | Stage 04 |
| D-15 | Role matrix and custom roles | Stage 04 |
| D-16 | Retention/deletion windows, RPO/RTO/SLOs | Stage 09/10 |
| D-17 | Billing in/out of first release | Roadmap |
| D-18 | Import/export formats | Stage 12 |
| D-19 | Legal/privacy/copyright review | Before beta |

The original 15 open questions are preserved in `docs/DECISIONS_AND_OPEN_QUESTIONS.md`; D-01–D-19 above are audit-specific additions. Only D-01–D-08 block Stage 01.

---

## 16. Exact safe next step

**No further work has been performed. Stage 01 has not started.**

1. Owner reads this report and the four specialist reports.
2. Owner answers **D-01 through D-08** (at minimum).
3. On explicit approval, Stage 01 begins with:
   - `git init` in `G:\Developing\kuroha`;
   - add `.gitignore`, `.editorconfig`, `.gitattributes`;
   - commit the existing 21 files as the audit baseline;
   - **do not push** until D-02 (visibility) and push approval are confirmed.
4. Then scaffold the pnpm workspace and Next.js shell per §14.

No dependencies, code, schema, DNS, or production changes should occur before that approval.

---

## 17. Exit gate

**Stage 00 is complete.** All five required reports exist:

- `docs/reports/STAGE_00_AUDIT_REPORT.md`
- `docs/reports/REPOSITORY_INVENTORY.md`
- `docs/reports/ARCHITECTURE_GAP_ANALYSIS.md`
- `docs/reports/SECURITY_AND_TENANCY_AUDIT.md`
- `docs/reports/DEPENDENCY_AND_TOOLING_AUDIT.md`

**Awaiting explicit owner approval before Stage 01.** No commit, push, install, migration, deployment, or DNS change was made.
