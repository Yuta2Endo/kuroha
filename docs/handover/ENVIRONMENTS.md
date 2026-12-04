# Environments

- Current reality: only a local development environment exists
- This document proposes staging and production; neither has been created

## Environment matrix

| Environment | Purpose | Data | Access | Status |
|---|---|---|---|---|
| Local | Development and automated tests | Synthetic only | Developer workstation | Exists |
| Staging | Release rehearsal, E2E, load tests, pentest | Synthetic or anonymised | Team + testers, behind auth or IP allowlist | To build |
| Production | Public service | Real user data | Public web; private operations | To build |

Staging must not receive copies of production personal data. If realistic volume
is needed, generate synthetic content at production-like scale.

## Proposed AWS-independent topology

Any provider is acceptable if it supports managed PostgreSQL, private networking,
TLS termination, and persistent volumes or object storage.

```
DNS: kuroha.org, www, api, *.kuroha.org
        │
   CDN / WAF (optional but recommended)
        │
   Load balancer (TLS)
     ├── web  (2 instances, port 3000; proxies media to the API)
     └── api  (2 instances, port 3001)
              │
        Managed PostgreSQL 18 (private subnet, HA, PITR)
              │
        Object storage (media; replaces the API local volume)
```

The worker runs as a separate process or container. It can share the API image
with a different command.

### Why two web and two API instances

There is no measured production capacity. Two instances provide rolling deploys
and one failure of headroom; sizing must be validated on staging with realistic
traffic. Do not publish capacity or uptime numbers from local loopback tests.

### Sticky sessions

Sessions are stored in PostgreSQL and validated through the web app, so no
sticky sessions are strictly required. If a load balancer terminates TLS, keep
the session cookie domain consistent across instances.

## DNS

Minimum records for the primary domain:

| Name | Type | Purpose |
|---|---|---|
| `kuroha.org` | A/AAAA or CNAME | Portal |
| `www.kuroha.org` | CNAME | Canonical redirect to apex |
| `api.kuroha.org` | A/AAAA or CNAME | API (if exposed publicly) |
| `*.kuroha.org` | A/AAAA or CNAME | Wiki subdomains |

Notes:

- Wiki subdomains are derived from the Wiki slug. A wildcard record is required.
- Custom domains are verified per Wiki with a DNS challenge before activation;
  production must add those hostnames to the TLS layer dynamically or via a
  certificate automation service.
- The API may be kept on a private hostname if the web app proxies all browser
  calls. The current web app calls `NEXT_PUBLIC_API_BASE_URL` directly from the
  browser, so the API hostname must be publicly resolvable and CORS-allowed.
- `TRUSTED_ORIGINS` must list every browser origin that calls the API, including
  the apex, `www`, and subdomain patterns if they make API calls.

## TLS

- Wildcard certificate for `*.kuroha.org` plus the apex, or automated per-host
  certificates.
- Terminate TLS at the load balancer; forward `X-Forwarded-Proto` and
  `X-Forwarded-For`.
- HSTS is emitted by the web app only when `NODE_ENV=production`. Confirm the
  header survives the proxy.
- Custom domains require certificate issuance after DNS verification. Define who
  owns that automation and what happens when issuance fails (see
  `docs/runbooks/domain-tls-failure.md`).
- The API should also be HTTPS in any shared environment, because cookies and
  bearer tokens cross the boundary.

## Cookies and origins

- Session cookie: HTTP-only, SameSite=Lax, Secure in production.
- `COOKIE_DOMAIN=.kuroha.org` enables sessions across Wiki subdomains. Omit it if
  each host must have an isolated session.
- `BETTER_AUTH_URL` and `NEXT_PUBLIC_APP_URL` must match the public web origin.
- `WEB_ORIGIN` is the single allowed API origin; `TRUSTED_ORIGINS` adds more.
- The API rejects unsafe requests with a foreign `Origin` header
  (`403 CSRF_ORIGIN_REJECTED`). A reverse proxy must not rewrite or drop
  `Origin`.

## Network and egress

| From | To | Port | Notes |
|---|---|---|---|
| Internet | load balancer | 443 | Public |
| Load balancer | web | 3000 | Private |
| Load balancer | api | 3001 | Private or public with TLS |
| API | web | 3000 | `AUTH_INTERNAL_URL` session validation |
| web/API | PostgreSQL | 5432 | Private, TLS if supported |
| web/API | Resend API | 443 | Outbound, optional |
| web/API | OIDC provider | 443 | Outbound, optional |
| ops | API metrics | 3001 | Scrape with bearer token |

## Local environment

- PostgreSQL 18 in Docker (`kuroha-postgres`) on `localhost:5432`.
- Databases: `kuroha` (development) and `kuroha_test` (tests).
- Web on `http://localhost:3000`, API on `http://localhost:3001`.
- `{slug}.localhost` routing is development-only middleware behaviour.
- Playwright starts its own web and API against `kuroha_test` and refuses to
  reuse existing servers.

## Environment promotion rules

1. Build once; promote the same artefact through staging to production.
2. Run migrations before starting the new API version, after a backup.
3. Run smoke tests against staging before promoting.
4. Never point staging at the production database.
5. Never enable demo mode, development outbox, or `AUTH_DEV_EXPOSE_TOKENS` in a
   shared environment.
