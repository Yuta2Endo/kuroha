# KUROHA — Architecture Gap Analysis

**Stage:** 00 — Repository and Architecture Audit  
**Date:** 2026-12-04  
**Scope:** Compare the target product in `docs/` with the actual repository, then recommend an implementation baseline.  
**Mode:** Read-only. No architecture was implemented.  
**Classification legend:** `VERIFIED` / `INFERRED` / `UNKNOWN`

---

## 1. Target vs actual in one table

| Dimension | Target (documented) | Actual (repository) | Class |
|---|---|---|---|
| Product | Multi-tenant independent Wiki network | Documentation only | VERIFIED |
| Web app | Next.js + React + TypeScript | Absent | VERIFIED |
| API | NestJS + REST/OpenAPI | Absent | VERIFIED |
| Database | PostgreSQL + Prisma | Absent | VERIFIED |
| Cache/queue | Redis + BullMQ | Absent | VERIFIED |
| Search | OpenSearch | Absent | VERIFIED |
| Storage | S3-compatible | Absent | VERIFIED |
| Edge | Cloudflare or equivalent | Cloudflare zone exists; origin returns 521 | VERIFIED |
| Observability | OpenTelemetry-compatible | Absent | VERIFIED |
| Tests | Vitest/Jest + Playwright | Absent | VERIFIED |
| Containers | Docker | No Dockerfile; daemon not running | VERIFIED |
| CI/CD | 11-step pipeline in `docs/12` | No workflows | VERIFIED |
| Multi-tenancy | Host-derived tenant + layered isolation | No implementation | VERIFIED |

**Conclusion:** this is a greenfield build. There is no existing implementation to preserve, refactor, or migrate. The only assets to preserve are the documents, the approved product decisions, the GitHub repository, and the live Cloudflare zone.

---

## 2. Functional requirements traceability

Every requirement ID below is copied from `docs/01_PRODUCT_REQUIREMENTS.md`. “Actual” is the state of `G:\Developing\kuroha` at audit time.

### 2.1 Portal

| ID | Requirement | Actual | Evidence | Class |
|---|---|---|---|---|
| FR-PORTAL-001 | Branded portal homepage at `kuroha.org` | ABSENT | No app/routes; domain returns 521 | VERIFIED |
| FR-PORTAL-002 | Only public/published content to anonymous users | ABSENT | No content model or query layer | VERIFIED |
| FR-PORTAL-003 | Global search: Wiki, article, category, user | ABSENT | No search implementation | VERIFIED |
| FR-PORTAL-004 | Pagination/cursor for discovery feeds | ABSENT | No API | VERIFIED |
| FR-PORTAL-005 | Loading/empty/error/unavailable states | ABSENT | No UI | VERIFIED |

### 2.2 Wiki creation and lifecycle

| ID | Requirement | Actual | Evidence | Class |
|---|---|---|---|---|
| FR-WIKI-001 | Authenticated users can create a Wiki within policy/limits | ABSENT | No auth, no tenant model | VERIFIED |
| FR-WIKI-002 | Immutable internal ID + unique slug | ABSENT | No schema | VERIFIED |
| FR-WIKI-003 | Public / unlisted / private visibility | ABSENT | No schema; semantics also undefined | VERIFIED |
| FR-WIKI-004 | Verified ownership transfer | ABSENT | No entity, endpoint, or flow | VERIFIED |
| FR-WIKI-005 | Suspend/archive with audit reason | ABSENT | No lifecycle implementation | VERIFIED |
| FR-WIKI-006 | Soft delete + retention/recovery window | ABSENT | No schema or jobs | VERIFIED |

### 2.3 Content

| ID | Requirement | Actual | Evidence | Class |
|---|---|---|---|---|
| FR-CONTENT-001 | Article fields (title, slug, body, summary, categories, tags, language, status, author, timestamps) | ABSENT | No schema | VERIFIED |
| FR-CONTENT-002 | Immutable published revisions | ABSENT | No revision model | VERIFIED |
| FR-CONTENT-003 | Compare and restore revisions | ABSENT | No diff/restore implementation | VERIFIED |
| FR-CONTENT-004 | Editor supports headings, lists, tables, quotes, code, images, references | ABSENT | No editor | VERIFIED |
| FR-CONTENT-005 | Allowlisted/sanitized embeds and uploads | ABSENT | No sanitizer or upload pipeline | VERIFIED |
| FR-CONTENT-006 | Drafts private to authorized members | ABSENT | No authorization | VERIFIED |
| FR-CONTENT-007 | Publication follows Wiki permissions/review | ABSENT | No workflow | VERIFIED |

### 2.4 Identity and access

| ID | Requirement | Actual | Evidence | Class |
|---|---|---|---|---|
| FR-IAM-001 | Server-side authorization for all protected actions | ABSENT | No server code | VERIFIED |
| FR-IAM-002 | Every Wiki resource authorized against its tenant | ABSENT | No tenancy implementation | VERIFIED |
| FR-IAM-003 | Role/permission changes audited | ABSENT | No audit implementation | VERIFIED |
| FR-IAM-004 | Private Wiki access invitation/membership controlled | ABSENT | No membership implementation | VERIFIED |
| FR-IAM-005 | Account recovery and session revocation | ABSENT | No identity implementation | VERIFIED |

### 2.5 Community and moderation

| ID | Requirement | Actual | Evidence | Class |
|---|---|---|---|---|
| FR-COMM-001 | Discussions enabled/disabled per Wiki | ABSENT | No community module | VERIFIED |
| FR-COMM-002 | Users can report content/accounts | ABSENT | No reports | VERIFIED |
| FR-COMM-003 | Moderators can hide/lock/restore/escalate | ABSENT | No moderation module | VERIFIED |
| FR-COMM-004 | Moderation actions require reason codes and audit records | ABSENT | No moderation/audit | VERIFIED |
| FR-COMM-005 | Notifications respect preferences and privacy | ABSENT | No notifications | VERIFIED |

### 2.6 Platform operations

| ID | Requirement | Actual | Evidence | Class |
|---|---|---|---|---|
| FR-OPS-001 | Operators can view tenant status and metrics | ABSENT | No admin surface | VERIFIED |
| FR-OPS-002 | Time-bound, reasoned, audited support access | ABSENT | No support-access entity or policy | VERIFIED |
| FR-OPS-003 | Feature flags target platform/tenant/cohort | ABSENT | No flag system | VERIFIED |
| FR-OPS-004 | Trackable data export and deletion workflows | ABSENT | No jobs or tracking | VERIFIED |

**Totals:** 32 functional requirements; **0 implemented**, **32 absent**. No requirement is “partially implemented”; there is no source code.

---

## 3. Non-functional requirements traceability

| ID | Requirement | Actual | Class |
|---|---|---|---|
| NFR-SEC-001 | Deny-by-default authorization | ABSENT — no authorization layer | VERIFIED |
| NFR-SEC-002 | Tenant isolation tested at API, query, search, cache, storage, job boundaries | ABSENT — no tests | VERIFIED |
| NFR-REL-001 | Backups and tested restoration | ABSENT — no data, no backup configuration | VERIFIED |
| NFR-PERF-001 | Measured performance budgets after baseline | UNMEASURABLE — no deployment | VERIFIED |
| NFR-SCALE-001 | Stateless web/API where practical | ABSENT — no application | VERIFIED |
| NFR-OBS-001 | Structured logs, metrics, traces, alerts | ABSENT | VERIFIED |
| NFR-A11Y-001 | WCAG 2.2 AA for core journeys | ABSENT — no UI | VERIFIED |
| NFR-I18N-001 | Locale-aware UI and content metadata | ABSENT — locales also undecided | VERIFIED |
| NFR-SEO-001 | Canonical URLs, sitemap, robots, OG, structured metadata | ABSENT — domain returns 521 | VERIFIED |
| NFR-DATA-001 | Reversible migrations with recovery plan | ABSENT — no schema or migrations | VERIFIED |

---

## 4. Proposed stack assessment

The stack in `docs/03_SYSTEM_ARCHITECTURE.md` is a **proposal**, not a verified implementation. Because the repository is empty, nothing conflicts with it; the question is whether it is the right *first* build.

| Concern | Proposed | Assessment | Recommendation |
|---|---|---|---|
| Web | Next.js + React + TS | Good fit for SEO-heavy public Wiki pages; SSR/ISR needed. | Keep. Pin Next 16.5 / React 19.3 / TS 6.0.3 (peer constraints in `DEPENDENCY_AND_TOOLING_AUDIT.md`). |
| Styling | Tailwind CSS | Good for token-driven design system. | Keep Tailwind 4.3; use CSS-first `@theme`; update `docs/09` wording. |
| UI primitives | shadcn/ui + Radix | Good accessibility baseline, but shadcn is copy-in code, not a dependency; review each primitive. | Use Radix primitives selectively; build a small KUROHA component layer rather than importing a whole kit. |
| Backend | NestJS + TS | Viable, but creates a second TypeScript runtime, duplicate DTO/validation, and a second auth/tenant context for a single-owner project. | **Defer.** Start with Next.js Route Handlers + a domain package. Introduce NestJS only if an independent API/team/scaling need is measured. |
| API | REST + OpenAPI | Good. Route Handlers can serve `/api/v1`; generate OpenAPI from Zod schemas. | Keep REST/OpenAPI; generate the contract from one schema source. |
| Database | PostgreSQL | Correct source of truth for tenants, revisions, audit. | Keep. |
| ORM | Prisma | Good migration ergonomics; it does not model RLS/partial indexes, and composite FKs require explicit schema/raw SQL review. | Keep for schema/migrations; use raw SQL migrations for RLS, composite FKs, partial indexes, triggers. Pin 7.10.1. |
| Cache/queue | Redis + BullMQ | Premature. Adds a stateful service before there is load. | **Defer Redis.** Use PostgreSQL outbox + `pg-boss` or `SKIP LOCKED` worker. Add Redis only on measured need. |
| Search | OpenSearch | Premature and operationally heavy. | **Defer.** Postgres FTS behind a `SearchPort`; OpenSearch later. |
| Storage | S3-compatible | Needed for media, but not Stage 01. | Use private bucket + tenant-prefixed keys + short-lived signed URLs; choose provider in Stage 07. |
| Edge | Cloudflare | Already owns DNS for `kuroha.org`; 521 origin. | Keep the zone; decide Workers vs Node origin before Stage 01 build target. |
| Observability | OpenTelemetry | Right direction; too early for Stage 01 beyond structured logs. | Add `pino` + correlation IDs in Stage 01; OTel/Sentry in Stage 10. |
| Tests | Vitest/Jest + Playwright | Good. | Vitest + Testing Library + Playwright + axe. |
| Containers | Docker | Useful for reproducible Postgres and CI. | Add Docker Compose for local Postgres in Stage 04; CI can use service containers. |

---

## 5. Module gap analysis

The logical modules are defined in `docs/03` §3. None exist.

| Module | Target responsibility | Actual | Gap / first design task | Stage |
|---|---|---|---|---|
| Identity | Accounts, credentials/OIDC, sessions | Absent | Choose auth model; session schema; MFA; recovery; rate limits | 03 |
| Authorization | Roles, permissions, policy evaluation | Absent | Define role matrix; policy interface; deny-by-default tests | 03–04 |
| Tenant | Wiki lifecycle, tenant context, settings | Absent | Host resolver; lifecycle state machine; settings schema | 04–05 |
| Domain | Host resolution, DNS verification, certificates | Absent | Verification challenge entity; activation gating; reserved slugs | 04 |
| Content | Pages, revisions, categories, tags, namespaces | Absent | Revision invariants; composite FKs; slug policy | 06 |
| Editor | Parsing, sanitization, media references | Absent | Choose Markdown vs blocks; sanitizer allowlist; renderer version | 06 |
| Media | Upload, scan, transform, delivery | Absent | Upload intent; MIME sniffing; private delivery; image re-encode | 07 |
| Search | Indexing, querying, ranking | Absent | `SearchPort`; tenant/visibility filters; re-authorization | 07 |
| Community | Discussions, comments, notifications | Absent | Thread/post model; notification preferences; mentions | 08 |
| Moderation | Reports, queues, enforcement | Absent | Reason codes; audit; appeal path; polymorphic target validation | 08 |
| Discovery | Portal feeds and recommendations | Absent | Transparent ranking; abuse resistance; demo data separation | 02 |
| Audit | Security/administrative audit trail | Absent | Append-only grants; redaction; correlation ID; retention | 03–04 |
| Analytics | Privacy-aware product analytics | Absent | Event schema; consent; no PII; tenant aggregation | 10 |
| PlatformAdmin | Operations and support tools | Absent | Break-glass; time-bound grants; audit explorer; flags | 09 |

---

## 6. Data model gaps

`docs/05_DATA_MODEL.md` is explicitly a logical model, not a schema. The following gaps must be resolved before the first migration.

### 6.1 Internal inconsistency — cross-tenant join tables

`docs/05` states: “Tenant-owned rows have non-null `wiki_id`.” But these join tables have no `wiki_id`:

- `PageCategory(page_id, category_id)`
- `PageTag(page_id, tag_id)`

**Risk:** a page in Wiki A can be linked to a category or tag in Wiki B unless every write validates both sides. A composite FK cannot enforce this without `wiki_id` on the join row.

**Recommendation:** add `wiki_id` to both join tables and use composite FKs `(wiki_id, page_id)` and `(wiki_id, category_id)` / `(wiki_id, tag_id)`. **Class:** VERIFIED (document text).

### 6.2 Missing or underspecified entities

| Area | Missing / underspecified | Why it matters |
|---|---|---|
| Identity | `Credential`, `EmailVerificationToken`, `PasswordResetToken`, `MfaFactor`, `RecoveryCode`; `User.email_verified_at`, `deleted_at`, `last_login_at`; `Session` lacks rotation/IP/user-agent metadata | Auth cannot be implemented safely without these |
| Authorization | `Role`, `Permission`, `RolePermission`, `PolicyVersion`; platform-vs-tenant role separation | Role matrix and audit require explicit grants |
| Tenancy | `WikiOwnershipTransfer`, `WikiStatusTransition`, `WikiDeletionRequest`, `WikiLimit`/`Entitlement` | FR-WIKI-004/005/006 and FR-OPS-004 have no storage |
| Domains | `WikiDomain` lacks `verification_token_hash`, `verified_at`, `last_checked_at`, `certificate_status`, `activated_at` | The lifecycle in `docs/04` §5 cannot be represented |
| Content | `Page.current_revision_id` is not constrained to the same page/Wiki; `PageRevision` lacks `parent_revision_id`, `content_hash`, `renderer_version`, `size_bytes`; `Page` lacks `deleted_at`, `published_at`, `language`, `license` | Revision integrity and sanitizer invalidation |
| Media | `UploadIntent`, `MediaVariant`, `MediaReference`, `MalwareScanResult`; `MediaAsset` lacks dimensions, variants, quarantine reason | Upload lifecycle in `docs/10` §5 cannot be represented |
| Community | `NotificationPreference`, `Mention`, `Block`, `Mute`, `Watch`, `ReportReason` | FR-COMM-002/005 |
| Moderation | `ModerationAppeal`, reason-code registry; polymorphic `target_id` validation | FR-COMM-003/004 |
| Audit | `SupportAccessGrant` (time-bound, reasoned); append-only grants/triggers; retention/partitioning | FR-OPS-002 and audit integrity |
| Ops | `FeatureFlag`, `FeatureFlagTarget`, `ExportJob`, `DeletionJob`, `IdempotencyKey`, `JobDeadLetter`; `OutboxEvent` lacks `tenant_id`, attempts, next attempt, last error | FR-OPS-003/004 and reliable workers |
| Legal | `ContentLicense`, `CopyrightComplaint`, `LegalHold` | `docs/10` §6 and privacy requirements |
| Search | Index version, projection metadata, reindex checkpoint | `docs/11` §2–3 |

### 6.3 Constraint and index gaps

| Gap | Consequence | Recommendation |
|---|---|---|
| No composite FKs carrying `wiki_id` | Cross-tenant references possible | Add `(wiki_id, id)` unique keys and composite FKs on every tenant-owned relation |
| `Page.current_revision_id` can point to another page/Wiki | Revision integrity broken | Composite FK `(wiki_id, page_id, current_revision_id)` → revisions `(wiki_id, page_id, id)` |
| Soft delete + unique slug | Slug cannot be reused, or uniqueness is bypassed | Partial unique index `WHERE deleted_at IS NULL`; tombstone policy |
| `WikiDomain.hostname` global unique | Correct, but normalization rules undefined | Store lowercase punycode; unique on normalized host; reject trailing dot/port |
| `PageCategory`/`PageTag` lack `wiki_id` | See §6.1 | Add tenant column and composite FKs |
| No partial unique index on active invitation | Duplicate invitations / token confusion | Unique `(wiki_id, lower(email)) WHERE accepted_at IS NULL AND revoked_at IS NULL` |
| No index for `(wiki_id, status, updated_at)` | Feed queries will scan | Add per `docs/05` §3 once query plans exist |
| Audit append-only not enforced | Application bug can rewrite history | DB grants + trigger; no UPDATE/DELETE for app role |

---

## 7. API contract gaps

`docs/06_API_CONTRACT.md` defines conventions and endpoint groups, but it is not an OpenAPI contract and is incomplete relative to the FRs.

### 7.1 Missing endpoint groups

| Area | Missing endpoints |
|---|---|
| Account security | Email verification, MFA enrollment/verification, recovery completion, revoke-all sessions, export/delete requests, notification preferences |
| Wiki lifecycle | Suspend, archive, restore, delete, ownership transfer, visibility change, settings/theme, limits |
| Domains | List/get/delete domains, activation status, DNS instructions, re-verification |
| Members | Accept/revoke/resend invitation, leave Wiki, list roles, change role, remove member |
| Content | Autosave draft, submit review, approve/request changes, archive/restore, diff, redirects, category/tag/namespace CRUD, Wiki-scoped search |
| Community | List/get threads, edit/delete post, mentions, watch, block/mute, report reasons |
| Moderation | List/get/assign/resolve reports, appeals, audit history |
| Media | List/get assets, variant URLs, signed URL refresh |
| Platform admin | Tenant list/status, support-access grants, audit explorer, feature flags, export/deletion jobs, health |
| Search | `GET /wikis/{wikiId}/search` (scoped) is absent; only global `GET /search` exists |

### 7.2 Contract-level gaps

1. **Tenant binding is undefined.** Every path uses `{wikiId}`, while `docs/02` says “Never trust a client-supplied tenant ID as proof of tenant context.” The contract must state that `{wikiId}` is an object reference that is checked against the host-derived tenant, or move to host-scoped routes (`/api/v1/wiki/...`) with no client-supplied tenant ID.
2. No OpenAPI document, error-code registry, or generated client.
3. No pagination envelope (`cursor`, `next_cursor`, `has_more`), no stable sort contract.
4. No idempotency header/key semantics for retryable writes.
5. No rate-limit classes per endpoint, despite `docs/07` requiring them.
6. No cache-policy declaration per endpoint.
7. No audit requirement declaration per endpoint.
8. No conditional requests (`ETag`/`If-Match`) for concurrent edits.
9. No file/upload content-type contract.
10. No deprecation/versioning policy beyond “v1”.

**Recommendation:** make Zod (or TypeBox) the single source of truth for request/response schemas, generate OpenAPI, and add a contract test that fails when an endpoint lacks an authorization declaration.

---

## 8. Design system gaps

| Area | Documented | Implemented | Gap |
|---|---|---|---|
| Color tokens | Dark + light tables | None | Light theme omits success/warning/danger/focus/overlay/disabled; contrast pairs unverified |
| Typography | Exo 2 + Inter, size ranges | None | No type scale values, line-height tokens, font loading strategy, or license verification |
| Spacing/shape | 4 px base, radii | None | No CSS variables or Tailwind `@theme` mapping |
| Components | ~30 primitives | None | No component inventory, states matrix, or keyboard behavior |
| Icons | Lucide outline/filled | None | No icon map; `lucide-react` major version pinned later |
| Motion | Short, reduced-motion | None | No duration/easing tokens |
| Theming | Constrained per-Wiki theme | None | No schema, validation, or contrast checker |
| Brand assets | Logo/symbol/favicon set | None | `docs/BRAND_ASSET_GUIDELINES.md` says a previous pack existed and the owner later requested a different direction; no files present |
| Accessibility | WCAG 2.2 AA | None | No focus-visible spec, target-size rules, or automated checks |

**Blocker for Stage 01:** the logo direction is unresolved. A text wordmark can unblock the shell, but the owner must confirm whether that is acceptable or provide/approve an asset.

---

## 9. Documentation inconsistencies and open design decisions

| ID | Inconsistency / gap | Impact | Class |
|---|---|---|---|
| DOC-001 | `docs/05` invariant says every tenant row has `wiki_id`, but `PageCategory`/`PageTag` omit it. | Cross-tenant integrity risk | VERIFIED |
| DOC-002 | `docs/06` uses `{wikiId}` paths while `docs/02` forbids trusting client tenant IDs. | IDOR/tenant-confusion risk | VERIFIED |
| DOC-003 | `docs/05` `WikiDomain` cannot represent the verification lifecycle in `docs/04`. | Domain feature cannot be built as written | VERIFIED |
| DOC-004 | `docs/09` references Tailwind config breakpoints; Tailwind 4 is CSS-first. | Stage 01 may create an ignored config | VERIFIED |
| DOC-005 | `docs/08` light theme omits status colors and focus tokens. | Incomplete theme; accessibility risk | VERIFIED |
| DOC-006 | `docs/10` leaves content format (Markdown vs blocks) undecided. | Blocks Stage 06 design; affects sanitizer and diffs | VERIFIED |
| DOC-007 | `docs/03` proposes NestJS/OpenSearch/Redis; no measured justification yet. | Over-engineering risk | INFERRED |
| DOC-008 | `docs/12` specifies an 11-step CI pipeline; no CI exists. | Security/release gate absent | VERIFIED |
| DOC-009 | `docs/BRAND_ASSET_GUIDELINES.md` references a prior brand pack and a later logo direction change; no assets or provenance. | Stage 01 visual identity blocked | VERIFIED |
| DOC-010 | No glossary, ADR directory, or architecture decision log. | Decisions will be lost or re-litigated | VERIFIED |
| DOC-011 | No default content license, privacy policy, terms, or retention schedule. | Legal/compliance gap before launch | VERIFIED |
| DOC-012 | `docs/DECISIONS_AND_OPEN_QUESTIONS.md` has 15 unresolved items; several block Stage 01/03/04. | Scope and security decisions undefined | VERIFIED |

---

## 10. Risk register

| ID | Risk | Likelihood | Impact | Mitigation | Class |
|---|---|---|---|---|---|
| R-01 | Building the full proposed stack (NestJS + OpenSearch + Redis + S3 + Cloudflare) before product validation | High | High | Start with one Next.js app + worker + Postgres; defer services | INFERRED |
| R-02 | Tenant isolation retrofitted after content features | High | Critical | Make tenant context and negative tests part of Stage 04 before content | INFERRED |
| R-03 | Auth library choice driven by convenience, not threat model | Medium | High | Written comparison + security review in Stage 03 | INFERRED |
| R-04 | Prisma + RLS + connection pooling misconfiguration | Medium | High | Raw SQL RLS, transaction-local settings, integration tests with two DB roles | INFERRED |
| R-05 | Custom domain / wildcard TLS / DNS takeover | Medium | High | Verification challenges, fail-closed host resolver, reserved slugs, no wildcard until designed | INFERRED |
| R-06 | Stored XSS via article content or SVG upload | Medium | Critical | Server-side sanitizer, CSP, no raw HTML, re-encode images, block SVG or sanitize | INFERRED |
| R-07 | Search/cache leaks private tenant data | Medium | Critical | Never authorize from index/cache; post-filter re-check; tenant keys; de-index on visibility change | INFERRED |
| R-08 | Private media exposed via guessable URL | Medium | High | Private bucket, signed short-lived URLs, tenant prefixes | INFERRED |
| R-09 | No CI/security gates; vulnerable dependency ships | High | Medium | Stage 01 CI with lint/typecheck/test/build/audit | VERIFIED |
| R-10 | Documentation lost because it is unversioned | Medium | High | Commit docs in Stage 01 with owner approval | VERIFIED |
| R-11 | `kuroha.org` 521 / unknown origin causes accidental DNS changes | Medium | High | Owner confirms ownership and intended origin; no changes in Stage 00/01 | VERIFIED |
| R-12 | Public repo discloses strategy/security docs | Medium | Medium | Decide private repo or reviewed public subset before push | VERIFIED |
| R-13 | Enterprise scope creep delays a usable foundation | High | High | Stage gates; Stage 01 explicitly excludes auth/DB/content | INFERRED |
| R-14 | Single maintainer / bus factor | High | Medium | Document runbooks, ADRs, and recovery procedures | INFERRED |
| R-15 | No license/legal review | Medium | Medium | Owner decision before any public distribution | VERIFIED |

---

## 11. Recommended architecture

### 11.1 Recommendation: modular monolith with two deployables

```text
┌─────────────────────────────────────────────────────────────┐
│ Cloudflare edge (existing zone, WAF, TLS, rate limits)      │
└──────────────────────────┬──────────────────────────────────┘
                           │
              ┌────────────▼─────────────┐
              │ apps/web                 │
              │ Next.js 16 App Router    │
              │ - SSR portal + Wiki      │
              │ - Route Handlers /api/v1 │
              │ - server-side authz      │
              └───────┬──────────┬───────┘
                      │          │
          ┌───────────▼──┐   ┌───▼────────────────┐
          │ packages/db  │   │ packages/domain    │
          │ Prisma + SQL │   │ policies, services │
          └───────┬──────┘   └───┬────────────────┘
                  │              │
          ┌───────▼──────────────▼───────┐
          │ PostgreSQL                   │
          │ source of truth, RLS, outbox │
          └───────────────┬──────────────┘
                          │
                 ┌────────▼─────────┐
                 │ apps/worker      │
                 │ outbox, email,   │
                 │ indexing, media  │
                 └──────────────────┘

packages/ui        design system + primitives
packages/contracts Zod schemas + generated OpenAPI
packages/config    eslint/ts/tailwind presets
infrastructure/    docker, CI, observability
```

**Why this shape:**

1. **One auth and tenant context.** A single Next.js runtime resolves the session, host, tenant, and authorization once. A separate NestJS API would duplicate this logic and create a second place to get tenant isolation wrong.
2. **One deployable for web + API in Stage 01–06.** Fewer moving parts, faster iteration, simpler rollback. Route Handlers are sufficient for REST/OpenAPI.
3. **Worker separated from the start.** Background jobs must not run inside request lifecycles; a separate process makes retries, idempotency, and tenant revalidation explicit.
4. **Domain package preserves extraction paths.** Modules communicate through typed services, not cross-module SQL. If search, media, or notifications later need independent scaling, they can be extracted behind the same interfaces.
5. **Postgres-first infrastructure.** No Redis, no OpenSearch, no message broker until measurements justify them. This matches the “modular monolith first” rule and reduces the attack/operations surface.

### 11.2 Alternative: docs-as-written (web + NestJS API + worker)

Choose this only if the owner requires a strict frontend/backend split, independent API consumers, or separate team ownership from day one. Costs:

- two TypeScript runtimes and build pipelines;
- duplicate DTO/validation/OpenAPI work;
- two session/tenant-context implementations to keep in sync;
- more CI, deployment, and observability complexity;
- higher chance of authorization drift between web and API.

If chosen, the domain package must be shared by both, and the API must be the only writer. The web app must not access the database directly.

### 11.3 Data and tenancy baseline

- Shared PostgreSQL cluster, shared schema, `wiki_id` on every tenant-owned row.
- Composite unique keys `(wiki_id, id)` and composite FKs on all tenant relations.
- Row-Level Security as defense-in-depth, with a restricted application role and transaction-local `app.current_wiki_id`; never as the only control.
- Platform admin access via time-bound, reasoned `SupportAccessGrant`, audited; no implicit bypass.
- Soft delete with partial unique indexes; retention jobs with legal-hold checks.
- Append-only audit table with DB-enforced grants.

### 11.4 Search, cache, queue, storage

- **Search:** `SearchPort`; Postgres FTS first; OpenSearch only after measured relevance/volume need. Always re-check authorization against PostgreSQL before returning protected content.
- **Cache:** start with Next.js/HTTP caching only; introduce Redis when a measured need appears. Cache keys include tenant, visibility, locale, and version. Cache is never an authorization source.
- **Queue:** PostgreSQL outbox + `pg-boss` (or `SKIP LOCKED`); job envelope carries `tenant_id`, `idempotency_key`, and revalidates state.
- **Storage:** private S3-compatible bucket (Cloudflare R2 candidate), tenant-prefixed keys, short-lived signed URLs, MIME sniffing, image re-encode, malware scan hook.

### 11.5 Hosting decision (blocking Stage 01 build target)

The existing zone is Cloudflare. Two viable shapes:

| Shape | Pros | Cons / verification needed |
|---|---|---|
| Next.js on a Node host (Docker/Fly/Render/VPS) behind Cloudflare | Prisma, Sharp, long-running workers straightforward; predictable Node runtime | You operate the host, patching, scaling, backups |
| Next.js on Cloudflare Workers (OpenNext/vinext) | Edge latency, managed scaling, integrated WAF | Prisma needs a driver adapter/Hyperdrive; Sharp and native modules do not run on Workers; worker jobs need a separate runtime; verify framework support and limits |

**Recommendation:** choose the Node host for the first build unless the owner specifically wants a Workers-first deployment. It keeps Prisma, Sharp, and background jobs simple and avoids betting the foundation on adapter maturity. Record the decision as an ADR before scaffolding.

---

## 12. Proposed Stage 01 plan (not started)

**Stage 01 goal:** foundation and design system only — no auth, database, tenancy, content, search, media, or deployment.

### 12.1 Workstreams

| # | Workstream | Deliverables |
|---|---|---|
| 1 | VCS and governance | `git init`; `.gitignore`, `.editorconfig`, `.gitattributes`; `LICENSE` decision; README rewrite; `docs/adr/0001-stack.md`; branch-protection proposal |
| 2 | Workspace and tooling | pnpm workspace; root `package.json` with `packageManager`/`engines`; `tsconfig.base.json`; ESLint 9 flat config; Prettier; Vitest; Playwright; strict peer dependencies |
| 3 | Next.js shell | App Router; strict TS; route groups for portal; `error.tsx`, `not-found.tsx`, `loading.tsx`; baseline security headers; env validation with Zod |
| 4 | Design tokens and theming | CSS variables for dark/light; Tailwind 4 `@theme`; Exo 2/Inter loading; theme toggle without FOUC; reduced-motion handling; contrast checks |
| 5 | Component primitives | Button, Input, Textarea, Select, Checkbox, Switch, Card, Badge, Alert, Skeleton, Dialog, Dropdown, Tabs, Toast, Tooltip; keyboard/focus/disabled/loading states |
| 6 | Portal shell | Header, footer, hero, search shell, section placeholders; explicit demo-data mode; responsive 360/768/1280; skip link; no fabricated metrics |
| 7 | Test and accessibility baseline | Unit tests for tokens/theme; component tests; Playwright smoke; axe checks; keyboard navigation |
| 8 | Documentation and CI | `docs/reports/STAGE_01_REPORT.md`; ADRs; local-development runbook; GitHub Actions: install/lint/typecheck/test/build/audit; no deploy |

### 12.2 Explicit non-goals

- No authentication, registration, sessions, or MFA.
- No PostgreSQL, Prisma schema, or migrations.
- No tenant/host resolution or domain verification.
- No article content, editor, revisions, search, media, or moderation.
- No production deployment, DNS change, or Cloudflare configuration.
- No OpenSearch, Redis, BullMQ, or S3.

### 12.3 Acceptance criteria

1. Clean checkout installs with `--frozen-lockfile`.
2. `lint`, `typecheck`, `test`, and `build` pass; exact commands recorded in the report.
3. Playwright smoke test passes for the portal shell at mobile and desktop widths.
4. axe reports no critical/serious violations on the shell.
5. Dark/light theme persists, has no flash of incorrect theme, and respects `prefers-color-scheme` and `prefers-reduced-motion`.
6. No horizontal overflow at 360 px; keyboard focus is visible and ordered.
7. No secrets, no `dangerouslySetInnerHTML`, no raw HTML rendering.
8. CI is green on a pull request; no deployment job.
9. `docs/reports/STAGE_01_REPORT.md` lists changed files, commands, results, and limitations.

### 12.4 Files likely to be created or changed

```text
package.json
pnpm-workspace.yaml
pnpm-lock.yaml
tsconfig.base.json
eslint.config.mjs
.prettierrc.json
.editorconfig
.gitignore
.gitattributes
.nvmrc
LICENSE                      # only after owner decision
README.md
apps/web/package.json
apps/web/next.config.ts
apps/web/tsconfig.json
apps/web/app/layout.tsx
apps/web/app/page.tsx
apps/web/app/globals.css
apps/web/app/(portal)/...
apps/web/components/...
packages/ui/...
packages/config/...
packages/contracts/...
playwright.config.ts
vitest.config.ts
.github/workflows/ci.yml
docs/adr/0001-stack.md
docs/adr/0002-repository-shape.md
docs/reports/STAGE_01_REPORT.md
```

### 12.5 Rollback

Stage 01 creates no data and deploys nothing. Rollback is `git revert` of the stage commit(s) or deletion of the local branch. No database, DNS, or production state is touched.

---

## 13. Decisions that block or shape Stage 01

| ID | Decision | Default recommendation | Blocks |
|---|---|---|---|
| D-01 | Initialize git locally and commit the docs? | Yes, after owner approval | Stage 01 start |
| D-02 | Keep GitHub repo public or make it private before pushing docs? | Private until launch; publish a reviewed subset later | Push approval |
| D-03 | Stack shape: one Next.js app + worker (A) or web + NestJS API + worker (B)? | A | Scaffolding |
| D-04 | Package manager: pnpm or npm? | pnpm (workspaces, strict peers) | Tooling |
| D-05 | Node version pin | 26.13.0 if confirmed Active LTS; otherwise latest LTS | Tooling |
| D-06 | Code license | Proprietary/all-rights-reserved until a deliberate open-source decision | `LICENSE` |
| D-07 | Hosting target: Node host vs Cloudflare Workers | Node host first | Next build target |
| D-08 | Logo/brand asset for the shell | Text wordmark placeholder until asset approved | Visual shell |
| D-09 | Auth provider | Defer to Stage 03; compare Better Auth vs Auth.js v5 beta vs first-party | Stage 03 |
| D-10 | Content format | Defer to Stage 06; Markdown + controlled extensions is the lower-risk default | Stage 06 |
| D-11 | Search/queue deferral | Approve Postgres FTS + Postgres queue first | Stage 07/10 |
| D-12 | Cloudflare zone ownership and 521 origin | Owner confirms account, origin, and intent; no changes | Stage 04 |
| D-13 | Initial locales/fallback | Defer to Stage 02; English-only shell is acceptable | Stage 02 |

---

## 14. Bottom line

- The product is fully specified but **0% implemented**.
- The biggest architectural risk is not a missing library; it is **building too much infrastructure before tenant isolation and content safety are proven**.
- The recommended path is a **single Next.js modular monolith + worker + PostgreSQL**, with Postgres-first search/queue, strict dependency pinning, and tenant isolation designed in Stage 04 before any content feature.
- Stage 01 should build the **foundation and design system only**, with a green CI gate and no production surface.
