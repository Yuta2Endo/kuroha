# Security Handover

- Reference: `docs/security/STAGE_11_SECURITY_REVIEW.md` (internal review)
- No independent penetration test has been performed
- No production secret manager, WAF, or managed antivirus exists yet

## Implemented controls

| Area | Control |
|---|---|
| Passwords | Argon2id, minimum 12 characters |
| Sessions | Database-backed, HTTP-only, SameSite=Lax, Secure in production, 30-day expiry with 24-hour update; platform administration rejects sessions older than 12 hours by default |
| MFA | TOTP with backup codes; enforced server-side for platform staff and privileged Wiki actions when the production flags are on |
| Email verification | Required before sign-in |
| Recovery | Single-use tokens with expiry; no account enumeration in responses |
| CSRF | SameSite cookie plus Origin allowlist on unsafe API methods (`403 CSRF_ORIGIN_REJECTED`) |
| CSP | Per-request nonce, `strict-dynamic`, no `unsafe-eval` in production, enforced in production |
| Headers | HSTS in production, `X-Content-Type-Options`, `Referrer-Policy`, `X-Frame-Options: DENY`, `Permissions-Policy`, COOP |
| Authorization | Server-side tenant guards, explicit `wiki_id`, platform role plus named permission |
| Audit | Append-only hash-chained events for password, passkey, OIDC, TOTP, and backup-code sign-ins, session ends, password changes and resets, completed email verification, factor changes, account-visible auth history with category and date filters, verification endpoint and CI script |
| Uploads | Size/type allowlist, signature scan, controlled delivery route, no execution |
| Rate limits | Sign-in, sign-up, recovery, general auth, community writes, feedback |
| Secrets | Not committed; repository secret scan and dependency audit in CI |
| Tenant isolation | Application-enforced; cross-tenant negative tests in the API suite |

## Known gaps (must be closed or accepted)

| Gap | Risk | Required action |
|---|---|---|
| PostgreSQL RLS needs production review | A wrongly permissive policy could leak data | Local enforcement, a non-owner runtime role, app-role suites, a restore drill, and an exhaustive protected/exempt table inventory pass; review policies against the managed database and real data before launch |
| Signature scanner is not antivirus | Malicious files may be stored and served | Integrate a real scanner and object storage with versioning |
| Step-up grants are not independently reviewed | The scope model has no external review | Guards require an exact permission, the wildcard is removed, the API and web share one contract catalog and label set, history names the confirmed action, and password, authenticator, and passkey confirmations plus Escape cancellation and the focus trap have end-to-end coverage on desktop and mobile under enabled flags; independent review remains |
| Session validation calls the web app per request | Web outage becomes auth outage; extra latency | Local API cache bounds the hop (30s TTL, 300s outage grace) and checks the shared session table before serving a cached entry; a local test proves two independent cache instances reject a session revoked on the other, while production-scale and regional coherence testing remains |
| No production secret manager | Secret sprawl and slow rotation | Adopt the platform secret manager and rotation runbook |
| No independent pentest | Unknown unknowns | Commission before launch |
| CSP allows inline styles | Weaker style injection defence | Move to hashed/nonced styles if feasible |
| CSP reports are logs only | Violations may go unnoticed | Ship the structured `csp.violation` logs to durable storage with alerts; review staging reports |
| Feedback has no deployed retention job | Unbounded personal data | Schedule `db:prune-feedback` and approve the period |
| No WAF/bot protection | Credential stuffing and scraping | Put the portal behind a WAF with rate limits |

## Penetration test scope

Give the tester:

- staging URL, test accounts for user, Wiki owner, platform support, platform
  auditor, and platform admin;
- permission to create Wikis and pages, upload files, post in talk pages, and
  submit feedback;
- the API base URL and OpenAPI/route list from `docs/06_API_CONTRACT.md`;
- written authorisation and an emergency contact;
- a rule that production data and production attack traffic are out of scope.

Priority targets:

1. Authentication: registration, verification, recovery, session fixation,
   logout, MFA bypass, backup-code reuse, rate-limit bypass.
2. Authorization: cross-tenant reads/writes, role escalation, support-access
   scope and expiry, platform permission boundaries, audit tampering.
3. Content: stored XSS through Markdown, HTML injection, media type confusion,
   path traversal, SSRF in any fetcher.
4. Uploads: polyglot files, oversized files, decompression bombs, malicious
   filenames, delivery headers.
5. CSRF/CORS: Origin handling, cookie scope, subdomain trust, custom domains.
6. CSP and headers: bypasses, report-only leakage, mixed content.
7. Data exposure: search leakage, private-Wiki enumeration, error messages,
   logs, metrics.
8. Abuse: feedback spam, report spam, rate-limit exhaustion, resource exhaustion.

## Test environment rules

- Use staging only, with synthetic data.
- Do not run denial-of-service tests against production.
- Do not attempt to access real user accounts or uploaded personal data.
- Report critical findings immediately, before the report is complete.
- Retest fixes before sign-off.

## Incident contacts and procedures

- Compromised account: `docs/runbooks/compromised-account.md`
- Leaked secret: `docs/runbooks/leaked-secret.md`
- Audit-chain failure: `docs/runbooks/database-restore.md` plus security lead
- Tenant abuse/suspension: `docs/runbooks/tenant-suspension.md`
- Domain/TLS failure: `docs/runbooks/domain-tls-failure.md`

## Residual risk statement

The platform is a beta-quality local implementation. It has meaningful
application-level controls, enforced row-level security behind a non-owner
runtime role, and automated negative tests, but it lacks managed antivirus, an
action-bound step-up grant (exact permission scope enforced, wildcard removed), an
external security review, and production secret
management. Public launch requires the acceptance checklist to be satisfied with
evidence, not assurances.
