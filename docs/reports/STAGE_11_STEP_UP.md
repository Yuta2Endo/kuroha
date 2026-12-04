# Stage 11 Step-Up Challenge

- Date: 2026-12-04
- Scope: re-authentication before privileged mutations
- Status: implemented locally; not deployed

> Update 2026-12-05: confirmation now also accepts a fresh authenticator (TOTP)
> code. The password design below is the original baseline; see
> `docs/reports/STAGE_11_STEP_UP_TOTP.md` for the TOTP increment.

This report describes the step-up challenge added after passkeys. It is a
**fresh password confirmation**, not a second factor. The account already had to
complete MFA (TOTP or passkey) at sign-in when it is enrolled. Step-up limits the
damage of a stolen session by requiring the password again shortly before a
privileged mutation.

## Why

Session cookies live for up to 30 days. Platform administration and Wiki
ownership can change visibility, memberships, domains, flags, and content
moderation. Requiring a recent password confirmation for those writes narrows
the window in which a stolen cookie is enough.

## Design

- `POST /api/v1/auth/step-up` verifies the account password against the
  `account.password` argon2id hash (same parameters as sign-in) and creates a
  grant for the current session.
- Grants live in `step_up_grants`, keyed uniquely by `session_id`, with
  `expires_at` and cascade delete from `"user"`.
- The default lifetime is `STEP_UP_TTL_SECONDS=600` (10 minutes), configurable
  between 60 and 3600 seconds.
- `GET /api/v1/auth/step-up` reports `{active, expiresAt}` for the current
  session. Expired grants are deleted on read.
- `REQUIRE_PLATFORM_STEP_UP=true` makes every non-safe platform request require
  an active grant.
- `REQUIRE_WIKI_STEP_UP=true` makes privileged Wiki mutations require one:
  Wiki update, members, domains, lifecycle, page review, publish, media
  management, search reindex, community moderation, and community settings.
- Reads and Wiki creation are not gated, so onboarding and normal browsing are
  unaffected.
- Production configuration validation requires both flags to be `true`.
- Every confirmation writes `auth.step_up` to the append-only audit trail with
  the actor and target set to the user id. The password and hash are never
  recorded.

## Errors

| Status | Code | Meaning |
|---|---|---|
| 400 | `STEP_UP_UNAVAILABLE` | the account has no password credential |
| 401 | `STEP_UP_INVALID_CREDENTIALS` | wrong password |
| 403 | `STEP_UP_REQUIRED` | a privileged mutation needs a grant |
| 429 | `STEP_UP_RATE_LIMITED` | more than 10 confirmations in 15 minutes |

## Tests

`apps/api/test/step-up.e2e-spec.ts` runs with both flags enabled:

1. Platform administrator, valid password: mutation blocked with
   `STEP_UP_REQUIRED`, wrong password rejected, correct password issues a grant,
   the mutation then succeeds, and status reports active.
2. Wiki owner: privileged Wiki update blocked until step-up, then succeeds.
3. Account without a password credential: `STEP_UP_UNAVAILABLE`.

API suite: 11 suites / 51 tests pass.

## Limitations

- Password confirmation is re-authentication, not a fresh second factor. TOTP
  confirmation was added on 2026-12-05, and passkey assertion on the same day.
- A grant is bound to one session and can be revoked for that session from
  account settings; otherwise it expires.
- The TTL is a trade-off between convenience and exposure. Ten minutes is a
  local default, not an approved production policy.
- Step-up is enforced by API guards. Any future privileged route must use
  `PlatformPermissionGuard` or `WikiPermissionGuard` to inherit it.
- There is no notification on step-up; it is only visible in the audit trail.

## Reproduce

```bash
pnpm --filter @kuroha/api db:migrate
REQUIRE_PLATFORM_STEP_UP=true \
REQUIRE_WIKI_STEP_UP=true \
pnpm test:api
```

In the browser, sign in, open `/account`, and use the "Sensitive actions" card.
The status changes to unlocked until the shown time.
