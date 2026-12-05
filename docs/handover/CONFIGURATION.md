# Configuration

- Scope: every variable read by the three applications at commit `373ce9a`
- Rule: the API and web app load their own `.env`; Next.js also reads
  `.env.local`. Container deployments should inject variables directly.

## Web (`apps/web`)

| Variable | Required | Default | Validation / notes |
|---|---|---|---|
| `NEXT_PUBLIC_DEMO_MODE` | no | `false` | `true` shows demo content; must be false in shared environments |
| `NEXT_PUBLIC_API_BASE_URL` | no | `http://localhost:3001/api/v1` | Baked into the client bundle at build time |
| `API_INTERNAL_URL` | no | same as `NEXT_PUBLIC_API_BASE_URL` | Server-only; use the private API address in containers, e.g. `http://api:3001/api/v1` |
| `NEXT_PUBLIC_APP_URL` | no | `http://localhost:3000` | Public web origin |
| `BETTER_AUTH_URL` | no | `http://localhost:3000` | Better Auth base URL; must match public web origin |
| `BETTER_AUTH_SECRET` | yes | none | At least 32 characters; random |
| `DATABASE_URL` | yes | none | PostgreSQL connection string; needs write access to identity tables |
| `AUTH_DEV_EXPOSE_TOKENS` | no | unset | Development only; exposes verification/reset tokens in the UI |
| `RESEND_API_KEY` | no | unset | Without it, mail goes to the development outbox |
| `RESEND_FROM_EMAIL` | no | `KUROHA <onboarding@resend.dev>` | Must be a verified sender in production |
| `AUTH_SIGNUP_RATE_LIMIT_MAX` | no | `5` | Per window defined in Better Auth |
| `AUTH_SIGNIN_RATE_LIMIT_MAX` | no | `10` | |
| `AUTH_RESET_RATE_LIMIT_MAX` | no | `5` | |
| `AUTH_TWO_FACTOR_RATE_LIMIT_MAX` | no | `3` | TOTP verification, per 10-second window |
| `AUTH_CHANGE_PASSWORD_RATE_LIMIT_MAX` | no | `3` | Password changes, per 10-second window |
| `AUTH_GENERAL_RATE_LIMIT_MAX` | no | `100` | |
| `OIDC_PROVIDER_ID` | no | unset | All four OIDC values must be set together |
| `OIDC_CLIENT_ID` | no | unset | |
| `OIDC_CLIENT_SECRET` | no | unset | Secret |
| `OIDC_DISCOVERY_URL` | no | unset | Must be HTTPS in shared environments |
| `COOKIE_DOMAIN` | no | unset | e.g. `.kuroha.org`; enables cross-subdomain sessions |
| `TRUSTED_ORIGINS` | no | unset | Comma-separated extra origins allowed by Better Auth |
| `PASSKEY_RP_ID` | no | hostname of `NEXT_PUBLIC_APP_URL` | WebAuthn RP ID; must be the registrable domain |
| `PASSKEY_ORIGIN` | no | `NEXT_PUBLIC_APP_URL` | Exact browser origin allowed for WebAuthn |

`NEXT_PUBLIC_*` values are public. Never put a secret behind that prefix.

## API (`apps/api`)

| Variable | Required | Default | Validation / notes |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development`, `test`, or `production` |
| `PORT` | no | `3001` | Positive integer |
| `WEB_ORIGIN` | no | `http://localhost:3000` | CORS origin; also the primary trusted origin |
| `AUTH_INTERNAL_URL` | no | `http://localhost:3000/api/auth` | Must be reachable from the API |
| `PASSKEY_RP_ID` | no | hostname of `WEB_ORIGIN` | WebAuthn RP ID; must match the web app's `PASSKEY_RP_ID` |
| `PASSKEY_ORIGIN` | no | `WEB_ORIGIN` | Exact origin used to verify passkey assertions |
| `DATABASE_URL` | yes | none | PostgreSQL connection string |
| `MEDIA_STORAGE_DIR` | no | `var/media` | Must be a persistent, writable directory |
| `METRICS_TOKEN` | production | unset | At least 16 characters; required when `NODE_ENV=production` |
| `CURSOR_HMAC_SECRET` | production | dev fallback | At least 16 characters; signs security-history and platform-audit cursors; required when `NODE_ENV=production` |
| `CURSOR_HMAC_SECRET_PREVIOUS` | no | unset | Previous cursor secret accepted during rotation |
| `REQUIRE_PLATFORM_MFA` | production | `false` | Must be `true` in production |
| `REQUIRE_WIKI_OWNER_MFA` | production | `false` | Must be `true` in production |
| `REQUIRE_PLATFORM_STEP_UP` | production | `false` | Require a recent password, TOTP, or passkey step-up for platform mutations; must be `true` in production |
| `REQUIRE_WIKI_STEP_UP` | production | `false` | Require a recent step-up for privileged Wiki mutations; must be `true` in production |
| `STEP_UP_TTL_SECONDS` | no | `600` | Step-up lifetime in seconds, 60-3600 |
| `PLATFORM_SESSION_MAX_AGE_SECONDS` | no | `43200` | Maximum session age for platform administration, 300-2592000 |
| `FEEDBACK_RETENTION_DAYS` | no | `180` | Used by `db:prune-feedback`; must be a positive integer |
| `BACKUP_RETENTION_DAYS` | no | `30` | Used by `db:backup`; `0` disables pruning of old dumps |
| `TRUSTED_ORIGINS` | no | unset | Comma-separated additional allowed origins |

The API validates this set with `apiEnvSchema` at startup and refuses to start on
an invalid production configuration. Both MFA flags, `METRICS_TOKEN`, and
`CURSOR_HMAC_SECRET` are mandatory in production.

## Worker (`apps/worker`)

| Variable | Required | Default | Notes |
|---|---|---|---|
| `NODE_ENV` | no | `development` | `development`, `test`, or `production` |

The worker currently logs a heartbeat every 30 seconds. It does not read the
database or a queue yet.

## Secrets inventory

| Secret | Used by | Rotation impact |
|---|---|---|
| `BETTER_AUTH_SECRET` | Web | Invalidates sessions and verification tokens |
| `DATABASE_URL` password | Web, API, scripts | Requires coordinated connection-string update |
| `METRICS_TOKEN` | API, scraper | Scrape breaks until updated |
| `CURSOR_HMAC_SECRET` | API | Existing audit and security-history cursors are rejected; clients restart from the first page |
| `RESEND_API_KEY` | Web | Mail delivery stops until updated |
| `OIDC_CLIENT_SECRET` | Web | OIDC login fails until updated |

Store secrets in the platform secret manager, not in images or `.env` files.
Inject at runtime. Rotate on a defined schedule and immediately after suspected
exposure (see `docs/runbooks/leaked-secret.md`).

Generate strong values:

```bash
openssl rand -base64 48   # BETTER_AUTH_SECRET
openssl rand -hex 32      # METRICS_TOKEN
```

## Production example

```dotenv
# web
NODE_ENV=production
NEXT_PUBLIC_DEMO_MODE=false
NEXT_PUBLIC_API_BASE_URL=https://api.kuroha.org/api/v1
NEXT_PUBLIC_APP_URL=https://kuroha.org
BETTER_AUTH_URL=https://kuroha.org
BETTER_AUTH_SECRET=<48-byte random>
DATABASE_URL=postgresql://kuroha_app:<password>@db.internal:5432/kuroha
RESEND_API_KEY=<secret>
RESEND_FROM_EMAIL=KUROHA <noreply@kuroha.org>
COOKIE_DOMAIN=.kuroha.org
TRUSTED_ORIGINS=https://www.kuroha.org

# api
NODE_ENV=production
PORT=3001
WEB_ORIGIN=https://kuroha.org
AUTH_INTERNAL_URL=https://kuroha.org/api/auth
DATABASE_URL=postgresql://kuroha_app:<password>@db.internal:5432/kuroha
MEDIA_STORAGE_DIR=/var/lib/kuroha/media
METRICS_TOKEN=<32-byte random>
CURSOR_HMAC_SECRET=<32-byte random>
REQUIRE_PLATFORM_MFA=true
REQUIRE_WIKI_OWNER_MFA=true
REQUIRE_PLATFORM_STEP_UP=true
REQUIRE_WIKI_STEP_UP=true
STEP_UP_TTL_SECONDS=600
PLATFORM_SESSION_MAX_AGE_SECONDS=43200
FEEDBACK_RETENTION_DAYS=180
TRUSTED_ORIGINS=https://www.kuroha.org
```

## Build-time pitfalls

- `NEXT_PUBLIC_API_BASE_URL` is embedded at build time. Changing it requires a
  rebuild, not just a restart.
- The API reads `apps/api/.env` relative to its working directory. Run it from
  `apps/api` or inject variables explicitly.
- `pnpm --filter @kuroha/api db:migrate` resolves migrations from the package
  directory; run it with that working directory.
- Do not set `AUTH_DEV_EXPOSE_TOKENS=true` outside local development.
