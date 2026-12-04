# ADR 0012: Beta feedback, request origin checks, and production CSP

- Status: accepted for local Stage 11
- Date: 2026-12-04
- Scope: Stage 11 beta and stabilization

## Context

Stage 11 turns the local product into something a controlled beta can use:
participants need a feedback channel, maintainers need a triage queue, and the
browser surface needs stricter defaults before any public exposure. No external
beta has run and no production environment exists.

## Decisions

### Feedback is first-class operational data

`POST /api/v1/feedback` stores a report in `beta_feedback` with a category, a
plain-text message, an optional page path, the reporter, and timestamps. Writes
are limited to five per user per rolling hour. Platform staff with
`platform:feedback_manage` (administrators and support) triage reports from
`/platform/feedback`; auditors cannot read the queue.

Triage changes status and notes only. The audit event
`platform.feedback_triaged` records the category and status transition, never
the message body. Feedback is rendered as text, never as Markdown or HTML, and
is excluded from request logs.

### Unsafe requests must come from a known origin

The API rejects `POST`, `PUT`, `PATCH`, and `DELETE` requests whose `Origin`
header is present and not allowlisted. `WEB_ORIGIN` and the comma-separated
`TRUSTED_ORIGINS` form the allowlist. Requests without an `Origin` pass because
non-browser clients and tests omit it, and the session cookie is still required.
Local `*.localhost` origins are accepted only outside production.

This is defense in depth on top of `SameSite=Lax` cookies, not a replacement for
a CSRF token.

### Production CSP is enforcing and narrower

The CSP derives `connect-src` from `NEXT_PUBLIC_API_BASE_URL`, removes
`unsafe-eval` in production, and adds `object-src 'none'`, `frame-src 'none'`,
`manifest-src 'self'`, `worker-src 'self' blob:`, and
`upgrade-insecure-requests`. Production sends an enforcing header; development
keeps report-only so HMR keeps working.

`script-src` still allows `'unsafe-inline'` because Next.js injects inline
bootstrap scripts without a nonce. A nonce-based policy is a follow-up that
needs staging verification.

### Beta usability defects are fixed, not documented around

`/create` is now a working, authenticated Wiki creation form, replacing a page
that said creation was unavailable. The footer describes the beta truthfully and
links to `/feedback`. The ambiguous copy that broke an existing content test was
corrected at the source.

### Indexes follow query shapes

Stage 11 adds indexes for audit ordering and action filters, membership checks,
unread notifications, and page revision history. They are not measured by the
public load mix and are not claimed as a throughput improvement.

## Consequences

- Beta participants have a supported channel; maintainers have a queue and an
  audit trail.
- Cross-origin state changes fail closed when an `Origin` header is present.
- Production builds ship a stricter CSP without breaking local development.
- Feedback retention, MFA, RLS, media scanning, and a penetration test remain
  production blockers.
- The load test remains a loopback microbenchmark and is reported as such.

## Follow-ups

- Define feedback retention and deletion.
- Add nonce-based CSP and verify it in staging.
- Consider a signed CSRF token if cookie scope widens beyond one origin.
- Replace the per-request session HTTP call with a cached, revocable strategy.
- Add real capacity tests against staging with production-like data.
