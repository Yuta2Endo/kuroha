# Stage 11 follow-up: CSP report intake

## Outcome

`apps/web/app/api/csp-report/route.ts` now accepts browser CSP reports through a
bounded, defensive intake instead of logging an unvalidated object.

The middleware already advertises `report-uri /api/csp-report`; development
uses `Content-Security-Policy-Report-Only` and production uses the enforcing
nonce policy.

## Intake behaviour

- Accepts `application/csp-report`, `application/reports+json`, and
  `application/json`, parsing the media type before any `;` parameters.
- Accepts both legacy `{"csp-report": {...}}` bodies and the Reporting API's
  `[{"type": "csp-violation", "url": "...", "body": {...}}]` shape, up to ten
  reports per request.
- Rejects bodies over 8 KiB by byte length, including a multibyte body that is
  under the limit in UTF-16 code units.
- Rejects malformed JSON and payloads with no report object.
- Sanitizes every logged field: strips control characters, collapses
  whitespace, and caps values at 512 characters.
- Redacts `document-uri` and `source-file` to origin plus path, dropping query
  strings and fragments. Preserves CSP tokens such as `inline`, `eval`, `self`,
  and `data:`/`blob:`.
- Applies a bounded in-memory limit of 60 requests per minute per forwarded
  client address. Over-limit requests return 204 without logging, so browsers
  do not enter a retry storm.
- Returns `Cache-Control: no-store` on every response.
- Writes one structured `csp.violation` JSON log entry per accepted report.

## Verification

| Check | Result |
|---|---|
| `pnpm format` | clean |
| `pnpm lint` | clean apart from the known Next.js pages warning |
| `pnpm typecheck` | 7/7 packages |
| `pnpm test` | 6 files / 24 tests, including CSP intake tests |
| `pnpm build` | 46 routes, including `/api/csp-report` |
| `pnpm test:e2e` | 41 passed, 1 skipped |

Unit tests cover legacy and Reporting API payloads, exact content-type
rejection, malformed JSON, byte-accurate oversize rejection, URI redaction,
control-character stripping, response cache headers, and the per-client rate
limit.

## Limits

- Reports are written to the application log only. There is no durable store,
  aggregation, dashboard, or alert routing. Production must ship the
  `csp.violation` events to its log platform with retention and alerts.
- The rate limit is per process and in memory. It is abuse resistance for a
  single instance, not a distributed guarantee; edge or WAF rate limits remain
  the production control.
- Enforced CSP still has to be validated in a staging browser against the real
  application origin.
