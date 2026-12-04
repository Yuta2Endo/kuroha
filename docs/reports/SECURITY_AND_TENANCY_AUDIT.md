# KUROHA — Security and Multi-Tenancy Audit

**Stage:** 00 — Repository and Architecture Audit  
**Date:** 2026-12-04  
**Mode:** Read-only. No authentication, authorization, schema, secret, DNS, or production change was made.  
**Classification legend:** `VERIFIED` / `INFERRED` / `UNKNOWN`

> **Important distinction:** because the repository contains no application code, most items below are **absent controls**, not discovered vulnerabilities. “Absent” means the control has not been built yet; it is not evidence of a breach. The only live attack surface is the public GitHub repository and the Cloudflare-managed domain.

---

## 1. Current attack surface

| Surface | State | Exposure | Class |
|---|---|---|---|
| Application | None | No HTTP app, no API, no auth | VERIFIED |
| Database | None | No schema, no data, no credentials | VERIFIED |
| Object storage | None | No bucket configuration in repo | VERIFIED |
| CI/CD | None | No workflows, no deployment secrets | VERIFIED |
| GitHub repository | Public, 1 commit, 8-byte README | Public metadata; no code or secrets | VERIFIED |
| GitHub branch protection | `main` unprotected | Force-push/deletion possible by anyone with write access | VERIFIED |
| Domain `kuroha.org` | Cloudflare zone, apex + `www` return 521 | Edge is live; origin unreachable | VERIFIED |
| Email | Cloudflare MX, SPF `~all`, DMARC `p=reject` | Email spoofing partially mitigated; DKIM selector unverified | VERIFIED / UNKNOWN |
| Secrets in repo | None found | No `.env`, keys, tokens, or credentials | VERIFIED |
| Production data | None | Nothing to exfiltrate or lose | VERIFIED |

**Positive findings:** no secrets are committed, no production application is exposed, and the domain has DMARC `p=reject`. These are genuine positives and should be preserved.

---

## 2. Security findings register

Severity reflects the risk to the **future** platform, not an active exploit today.

| ID | Finding | Severity | Exploitability now | Class | Required action | Stage |
|---|---|---|---|---|---|---|
| SEC-001 | Specification set is unversioned and not backed up in the remote. Loss or silent edit is undetectable. | High | Process | VERIFIED | Initialize git; commit docs with owner approval; tag audit baseline | 01 |
| SEC-002 | Public repo has no license, no branch protection, and no security policy. | Medium | Low | VERIFIED | Decide visibility; protect `main`; add `SECURITY.md`; enable secret scanning | 01 |
| SEC-003 | `kuroha.org` returns 521; origin and Cloudflare account ownership are unknown. Accidental DNS changes could break email or domain. | High | Infrastructure | VERIFIED / UNKNOWN | Owner confirms account, origin, and intent; no changes without rollback plan | 04 |
| SEC-004 | No authentication or session implementation exists. | High (future) | None | VERIFIED | Design auth in Stage 03; threat model before code | 03 |
| SEC-005 | No authorization layer; deny-by-default cannot be enforced. | Critical (future) | None | VERIFIED | Policy interface + tests in Stage 03/04 | 03–04 |
| SEC-006 | No tenant isolation implementation or negative tests. | Critical (future) | None | VERIFIED | Host resolver, tenant context, RLS, composite FKs, test suite | 04 |
| SEC-007 | No CI security gates (lint, audit, secret scan, dependency scan, build). | High | None | VERIFIED | Stage 01 CI; fail closed | 01 |
| SEC-008 | No lockfile or dependency pinning; npm `latest` currently resolves to unsafe combinations (Prisma 8 RC, TS 7, ESLint 10). | High | Supply chain | VERIFIED | Exact pins, lockfile, strict peers, prerelease ban | 01 |
| SEC-009 | No application security headers or CSP; only Cloudflare error-page defaults observed. | Medium (future) | None | VERIFIED | CSP, HSTS, frame-ancestors, Referrer-Policy, Permissions-Policy in Stage 01 | 01 |
| SEC-010 | Email authentication incomplete: SPF `~all` (softfail), DMARC `p=reject` present, DKIM selector and CAA/DNSSEC unverified. | Low | Spoofing | VERIFIED / UNKNOWN | Verify DKIM with provider; consider `-all`; add CAA; evaluate DNSSEC | 10 |
| SEC-011 | No MFA or privileged-access model for platform admins/Wiki owners. | High (future) | None | VERIFIED | TOTP/WebAuthn; enforce for privileged roles; recovery codes | 03 |
| SEC-012 | No audit trail or append-only enforcement. | High (future) | None | VERIFIED | `AuditEvent` + DB grants/triggers + correlation ID | 03–04 |
| SEC-013 | No rate limiting for login, registration, recovery, search, upload, or writes. | High (future) | None | VERIFIED | Edge + app rate limits; per-account and per-IP | 03/10 |
| SEC-014 | No backup, restore, or disaster-recovery evidence (no data yet). | High (future) | None | VERIFIED | Define RPO/RTO; automate backups; run restore drills | 10 |
| SEC-015 | No content sanitizer or safe-rendering pipeline. | Critical (future) | None | VERIFIED | Server-side allowlist sanitizer; CSP; no raw HTML | 06 |
| SEC-016 | No host resolver or server-derived tenant context. | Critical (future) | None | VERIFIED | Fail-closed host→tenant resolver; no client tenant trust | 04 |
| SEC-017 | API contract uses `{wikiId}` paths while docs forbid trusting client tenant IDs. Binding rule is undefined. | Critical (future) | None | VERIFIED | Bind path ID to host tenant, or use host-scoped routes | 04/06 |
| SEC-018 | Cookie scope for subdomains/custom domains is undefined; broad `Domain=.kuroha.org` cookies enable subdomain cookie tossing. | High (future) | None | VERIFIED | Central auth exchange or strict host-only cookies; `__Host-` where possible | 03–04 |
| SEC-019 | RLS + Prisma + connection pooling design is unspecified; RLS is only “where operationally compatible”. | High (future) | None | VERIFIED | Restricted DB role, transaction-local tenant setting, integration tests | 04 |
| SEC-020 | Tenant join tables (`PageCategory`, `PageTag`) lack `wiki_id`; composite FKs cannot prevent cross-tenant links. | High (future) | None | VERIFIED | Add `wiki_id` + composite FKs | 04/06 |
| SEC-021 | Search/cache leakage controls are documented but unimplemented. | Critical (future) | None | VERIFIED | Never authorize from index/cache; post-filter re-check; tenant keys | 07 |
| SEC-022 | Private media delivery and signed-URL design are unimplemented. | High (future) | None | VERIFIED | Private bucket, tenant prefixes, short TTL, no public ACL | 07 |
| SEC-023 | Background-job tenant revalidation and idempotency contracts are undefined. | High (future) | None | VERIFIED | Job envelope with tenant/version/idempotency; re-check on run | 07/10 |
| SEC-024 | Export/deletion workflows are undefined; tenant boundary and audit absent. | High (future) | None | VERIFIED | Tenant-bounded export jobs; signed download; audit; retention | 09–10 |
| SEC-025 | Domain verification/subdomain takeover controls are only prose; no challenge entity or activation gate. | High (future) | None | VERIFIED | Verification token, DNS re-check, activation after TLS/health | 04 |
| SEC-026 | Slug normalization (case, IDN/punycode, trailing dot, reserved names) is unspecified beyond a short list. | Medium (future) | None | VERIFIED | Central normalizer + reserved registry + collision checks | 04 |
| SEC-027 | No privacy policy, terms, retention schedule, or legal-hold model. | Medium | Legal | VERIFIED | Legal review; retention matrix; export/delete workflows | 10 |
| SEC-028 | GitHub/Cloudflare account security (2FA, SSO, recovery) is not visible. | Medium | Account takeover | UNKNOWN | Owner confirms and enables 2FA/SSO | now |
| SEC-029 | Single-maintainer bus factor; no incident-response contacts or runbooks. | Medium | Operational | INFERRED | Document runbooks and recovery ownership | 10 |
| SEC-030 | No vulnerability disclosure process or security contact. | Low | None | VERIFIED | Add `SECURITY.md` and private reporting | 01 |

---

## 3. Authentication and session model review

No auth model exists. The following is a design review of what `docs/07` requires and what must be decided before Stage 03.

### 3.1 Identity model options

| Option | Pros | Cons | Recommendation |
|---|---|---|---|
| Managed OIDC provider (Auth0/Entra/Keycloak/Cloudflare Access) | Strong MFA, recovery, compliance; less custom security code | Vendor cost/lock-in; integration complexity; data residency | Consider for enterprise |
| Better Auth 1.7.x | Stable, TypeScript-native, sessions/MFA ecosystem | Younger project; review advisories and maintainership | Viable candidate |
| Auth.js v5 (`next-auth` beta) | Familiar Next.js integration | Currently beta (`5.0.0-beta.32`); security boundary on beta code | Avoid for v1 unless risk accepted in writing |
| First-party sessions | Full control; minimal dependencies | Highest implementation risk; MFA/recovery/CSRF all custom | Only with a security review |

**Decision:** Stage 03 must produce a written comparison and threat model before choosing. Do not let Stage 01 scaffolding implicitly choose an auth library.

### 3.2 Required session properties

- Cookie-based session with `HttpOnly`, `Secure`, `SameSite=Lax` (or `Strict` where compatible), and a `__Host-` prefix where the cookie is host-only.
- Opaque session ID; store only a hash server-side; rotate on login and privilege change.
- Absolute expiry and idle expiry; “revoke all sessions”; per-session device/last-seen metadata.
- No session tokens in `localStorage`, URLs, logs, or client bundles.
- CSRF: `SameSite` plus Origin/Referer validation for state-changing requests; double-submit token where cross-site form posts are possible.
- Session fixation prevention: new session ID on authentication.
- Account enumeration resistance: uniform responses and timing for login/recovery.
- Recovery tokens: ≥32 bytes random, hashed at rest, single-use, short TTL, invalidate on use.
- Email verification before privileged actions; email change requires verifying both addresses.
- MFA: TOTP and preferably WebAuthn/passkeys; recovery codes hashed; enforce for platform admins and Wiki owners/admins.
- Password storage (if local): Argon2id with calibrated parameters; breached-password check; no password hints; rate-limited verification.
- OAuth/OIDC account linking: never link solely by unverified email; require explicit confirmation.
- Support impersonation: no silent impersonation; explicit time-bound grant, visible banner, audit record.

### 3.3 Cookie scope across subdomains and custom domains — critical design decision

The platform serves `kuroha.org`, `{slug}.kuroha.org`, and custom domains. A cookie set with `Domain=.kuroha.org` is sent to **every** tenant subdomain. If any tenant subdomain can run untrusted JavaScript or set cookies, it can perform cookie tossing/session fixation against the apex.

**Recommended design:**

1. Authenticate only on a central host (`kuroha.org` or `auth.kuroha.org`).
2. Keep the session cookie host-only on the central host (`__Host-` prefix).
3. For Wiki subdomains/custom domains, issue a short-lived, audience-bound signed token via a redirect exchange (OIDC-like code flow), or use a separate host-only session per verified host.
4. Never set auth cookies on tenant-controlled custom domains.
5. If a broad `Domain=.kuroha.org` cookie is unavoidable, use `__Secure-` prefix, forbid tenant-controlled JS on auth pages, isolate static content, and document the residual cookie-tossing risk.

This decision must be made before Stage 04 host resolution.

---

## 4. Multi-tenancy design review

### 4.1 Host resolution algorithm (required)

1. Read the host from the trusted edge/proxy header only; never trust arbitrary `X-Forwarded-Host` from the client.
2. Normalize: lowercase, strip port, strip trailing dot, IDNA/punycode, reject invalid characters and overlong labels.
3. Exact-match platform hosts (`kuroha.org`, `www`, reserved infrastructure) → portal context.
4. Exact-match a `WikiDomain` row with `verification_status = verified`, `status = active`, TLS ready → tenant context.
5. Unknown, pending, unverified, suspended, archived, or deleted host → **fail closed** (404/410), never fall back to a default tenant.
6. Cache host→tenant with a short TTL and explicit invalidation on domain/tenant changes; do not serve stale mappings for suspended tenants.
7. Log the resolved host and tenant ID with the correlation ID; never log full URLs containing tokens.

### 4.2 Tenant context

Every request should carry an immutable server-built context:

```text
TenantContext {
  requestId
  host
  wikiId | null          // null = portal/platform
  wikiStatus
  visibility
  actorUserId | null
  platformRoles[]
  wikiRoles[]
  permissions[]
}
```

Rules:

- The context is built **after** host resolution and authentication, never from a request body/query.
- Every tenant-scoped repository method requires `TenantContext`; raw database access outside repositories is prohibited by lint/review.
- `findUnique({ id })` is forbidden for tenant-owned resources; queries must include `wiki_id`.
- Platform roles do not grant Wiki content access; support access requires a separate audited grant.

### 4.3 Database isolation

**Recommended:** shared PostgreSQL cluster, shared schema, `wiki_id` on every tenant-owned row, with layered controls:

1. Application authorization (primary).
2. Repository tenant predicates (primary).
3. Composite foreign keys (integrity).
4. Row-Level Security (defense in depth).
5. Restricted DB role that cannot bypass RLS.

RLS implementation notes:

- Use `FORCE ROW LEVEL SECURITY` on tenant tables.
- Set `app.current_wiki_id` with `SET LOCAL` inside the same transaction as the query.
- Use a transaction-mode pooler carefully; session-level settings can leak across pooled connections. `SET LOCAL` avoids this, but Prisma interactive transactions must be used consistently.
- Test with a non-owner role; table owners bypass RLS unless forced.
- Add integration tests that attempt cross-tenant reads with the app role and expect zero rows.

**Class:** INFERRED (design recommendation based on verified absence).

### 4.4 Composite keys and cross-tenant integrity

Required pattern:

```sql
-- every tenant table
UNIQUE (wiki_id, id)

-- child table
FOREIGN KEY (wiki_id, parent_id) REFERENCES parent (wiki_id, id)
```

Apply to at least: pages/revisions, categories, tags, namespaces, discussions/posts, media, reports, moderation actions, invitations, domains, audit rows, outbox rows.

Specific fixes:

- `Page.current_revision_id` → composite FK to `(wiki_id, page_id, id)` on revisions.
- `PageCategory`/`PageTag` → add `wiki_id` and composite FKs to both sides.
- `DiscussionPost.thread_id` → composite FK to `(wiki_id, thread_id)`.
- Polymorphic `target_id` in reports/moderation → store `target_wiki_id` and validate target type/tenant in the service; no raw FK possible.

### 4.5 API contract and IDOR

`docs/06` uses `/wikis/{wikiId}/...`. A path parameter is an object reference, not proof of tenant context.

**Required rule (choose one and write it into the contract):**

- **Option A (recommended):** keep `{wikiId}` for platform/admin APIs, but every tenant-facing request must prove `wikiId === TenantContext.wikiId`; mismatch returns 404 (not 403, to avoid existence disclosure).
- **Option B:** remove `{wikiId}` from tenant-facing routes (`/api/v1/wiki/pages/...`) and derive the tenant exclusively from the host.

Either way, add a contract test that enumerates every route and asserts an authorization declaration and tenant-binding rule.

### 4.6 Search isolation

- Index only public/published content, or index private content with explicit `wiki_id` + `visibility` fields and never return it without a database re-check.
- Apply tenant and visibility filters **before** snippets/facets/autocomplete.
- De-index promptly on visibility change, suspension, archive, deletion, or slug/domain change.
- Treat search results as untrusted hints: re-load the authoritative row and re-authorize before rendering.
- Rate-limit expensive queries and cap fuzzy/wildcard expansion.

### 4.7 Cache isolation

- Cache keys must include: schema version, host/tenant ID, visibility class, locale, resource type, resource ID, revision/version.
- Private/authenticated responses: `Cache-Control: private, no-store`; no shared CDN cache.
- Public responses: explicit `s-maxage`/`stale-while-revalidate`; purge on publish/unpublish/visibility/tenant-status change.
- Never use cache membership as authorization; a cache hit must still pass the policy check or be keyed to an already-authorized context.

### 4.8 Media isolation

- Private bucket by default; no public ACLs.
- Object key prefix `wiki/{wikiId}/...`; store ownership/tenant/checksum in DB.
- Signed URLs short-lived and audience-bound; never expose a permanent public URL for private media.
- Validate actual MIME by content sniffing, not extension; re-encode images; block or sanitize SVG; scan for malware where supported.
- Deleting a media row must invalidate derived variants and CDN cache.

### 4.9 Background jobs

Job envelope must include:

```text
{ jobId, type, tenantId, resourceId, expectedVersion,
  idempotencyKey, attempts, createdAt }
```

Worker rules:

- Re-load tenant and resource state at execution time; skip if suspended/deleted or version changed.
- Re-check authorization for user-initiated jobs.
- Idempotent handlers; dead-letter queue; bounded retries with backoff.
- Never log payloads containing private content or tokens.

### 4.10 Logs, audit, and exports

- Structured logs include `requestId`, `tenantId`, `actorId`, route, status, latency; redact tokens, cookies, emails, IPs, and content.
- Audit events are append-only, include actor/tenant/action/target/reason/requestId, and are queryable only by authorized operators.
- Exports are tenant-bounded, audited, time-limited, and delivered via signed URLs; no cross-tenant joins.
- Deletion jobs honor legal holds and retention; produce an audit record.

---

## 5. Threat model mapping (`docs/07`)

| Threat | Current state | Required control | Stage |
|---|---|---|---|
| Cross-tenant disclosure/modification | Not implemented | Host resolver, tenant context, composite FKs, RLS, negative tests | 04 |
| IDOR / broken object-level authorization | Not implemented | Policy check per resource; no bare `findUnique(id)`; contract tests | 04/06 |
| Account takeover / session theft | Not implemented | MFA, rotation, revocation, secure cookies, rate limits | 03 |
| Stored/reflected XSS | Not implemented | Allowlist sanitizer, CSP, output encoding, no raw HTML | 06 |
| CSRF | Not implemented | SameSite + Origin checks + token | 03 |
| SSRF via previews/embeds | Not implemented | URL allowlist, private/link-local IP block, redirect revalidation | 06/07 |
| Malicious uploads/parser abuse | Not implemented | MIME sniffing, size limits, re-encode, malware scan, parser limits | 07 |
| Search/cache leakage | Not implemented | Tenant/visibility filters, re-authorization, key hygiene | 07 |
| Domain takeover / host-header injection | Not implemented | Verification challenge, fail-closed resolver, reserved slugs | 04 |
| Spam/scraping/brute force/DoS | Not implemented | Edge + app rate limits, anomaly detection, quotas | 03/10 |
| Privilege escalation via roles/invitations | Not implemented | Explicit role grants, confirmation, audit, negative tests | 04 |
| Secret leakage in logs/source maps/bundles | No secrets present | Secrets manager, redaction, source-map policy | 01/10 |

---

## 6. Negative test matrix (required before Stage 06)

These tests do not exist yet. They are the acceptance contract for tenant isolation.

| # | Test | Expected result | Stage |
|---|---|---|---|
| T-01 | User A requests Wiki B page by guessed ID | 404/403; no title, existence, or timing leak | 04 |
| T-02 | User A updates/deletes Wiki B page | Denied; no mutation; audit denial | 04 |
| T-03 | User A lists Wiki B members | Denied; empty/404 | 04 |
| T-04 | User A searches a private Wiki B term | No result, snippet, facet, or autocomplete leak | 07 |
| T-05 | Cache is warm with Wiki B object; User A requests it | Cache miss or authorization re-check; no leak | 07 |
| T-06 | User A requests Wiki B media signed URL | Denied; URL not reusable across tenants | 07 |
| T-07 | Job for Wiki B runs after B is suspended | Job no-ops; no write; audit | 07/10 |
| T-08 | User A exports data | Only A-authorized rows; no B rows | 09 |
| T-09 | Request with `Host: b.kuroha.org` and A session | B context only if A is a B member; otherwise denied | 04 |
| T-10 | Unknown/pending/unverified host | 404/410; no default tenant fallback | 04 |
| T-11 | Suspended Wiki public request | Not publicly readable; writes denied | 04 |
| T-12 | Anonymous request to private Wiki | 404/401; no name/title/member leak | 04 |
| T-13 | Invitation token reused/expired | Rejected; no membership change | 04 |
| T-14 | Editor tries to grant Owner | Denied; audit record | 04 |
| T-15 | Cross-origin POST without CSRF token | Rejected | 03 |
| T-16 | Article contains `<script>`/event handler | Sanitized; no execution | 06 |
| T-17 | SVG upload with script | Rejected or sanitized; no active content | 07 |
| T-18 | Embed URL resolves to `127.0.0.1`/metadata IP | Blocked | 06/07 |
| T-19 | Login brute force | 429/backoff after threshold | 03 |
| T-20 | Revoked session cookie reused | Rejected | 03 |
| T-21 | MFA challenge bypass attempt | Denied | 03 |
| T-22 | Expired support-access grant | Denied; audit | 09 |
| T-23 | Slug collision with reserved name (`admin`, `api`) | Rejected | 04 |
| T-24 | Unicode/IDN host homograph | Normalized/rejected per policy | 04 |

---

## 7. Security gates by stage

| Gate | Requirements |
|---|---|
| Stage 01 | No secrets; pinned dependencies; lockfile; strict peers; CI lint/typecheck/test/build/audit; CSP baseline; security headers; no raw HTML; branch protection proposal |
| Stage 03 | Auth threat model; session rotation/revocation; CSRF; rate limits; MFA design; account-enumeration tests; recovery tests |
| Stage 04 | Host resolver fail-closed tests; tenant context; composite FKs; RLS integration test; cross-tenant negative suite; support-access design |
| Stage 06 | Sanitizer corpus; CSP; XSS tests; revision immutability; renderer versioning |
| Stage 07 | Search/cache/media leak tests; upload abuse; SSRF; signed URL expiry |
| Stage 09 | Privileged access review; break-glass audit; export/deletion tracking |
| Before beta (`docs/07` §5) | Tenant isolation suite; authorization matrix review; dependency/container scans; sanitizer tests; rate limits; restore test; headers; incident/key rotation docs |
| Before enterprise | Independent penetration test; threat model review; DR exercise; privileged access review; disclosure process |

---

## 8. Owner actions (non-code, can be done now)

1. Enable 2FA/SSO on the GitHub account and the Cloudflare account; confirm who owns the `kuroha.org` zone and the origin.
2. Decide whether the GitHub repository stays public; if public, do not push internal security/strategy docs without review.
3. Enable branch protection on `main` (require PR, no force-push, no deletion) once the first real commit lands.
4. Enable GitHub secret scanning, Dependabot alerts, and private vulnerability reporting.
5. Confirm the intended state of the 521 origin before any DNS or origin change.
6. Verify the DKIM selector with the email provider; consider tightening SPF from `~all` to `-all` after confirming all senders.
7. Add a CAA record once the TLS/hosting provider is chosen; evaluate DNSSEC with the registrar/Cloudflare.
8. Approve a retention schedule and legal/privacy review before collecting user data.
9. Name an incident-response owner and a backup/restore owner.

---

## 9. Residual risk statement

- **Today:** no application data exists, so cross-tenant leakage, account takeover, and content XSS are not exploitable. The live risks are process and infrastructure: unversioned docs, an unprotected public repo, and a domain with an unknown origin returning 521.
- **At Stage 04:** if tenant isolation is not designed before content features, the platform will accumulate unsafe query patterns that are expensive to retrofit. This is the single highest architectural risk.
- **At Stage 06/07:** content sanitization, search/cache isolation, and media privacy are the most likely sources of a critical breach. They must be tested with negative cases, not just happy paths.
