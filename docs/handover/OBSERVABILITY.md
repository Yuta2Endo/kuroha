# Observability

- Current reality: application emits logs, metrics, and health endpoints; no
  dashboards, log pipeline, paging, or tracing is deployed
- Alert definitions exist in `deploy/observability/alerts.yml`

## Health endpoints

| Endpoint | Meaning | Use |
|---|---|---|
| `GET /api/v1/health` | Process is alive | Liveness probe; restart on repeated failure |
| `GET /api/v1/health/ready` | Executes `select 1` | Readiness probe; remove from rotation on 503 |

Readiness returns 503 with a structured body when the database is unavailable.
Do not use liveness to decide traffic routing.

## Logs

- One JSON line per API request on completion.
- Fields: `event`, `requestId`, `method`, route pattern, `status`, `durationMs`.
- No query strings, cookies, bodies, tokens, or content.
- `X-Request-ID` is returned to the client and can be correlated with logs.
- Worker logs `worker.started` and `worker.heartbeat` every 30 seconds.

Recommended pipeline: ship stdout to the platform log service, retain 30 days
(owner decision), restrict access, and alert on error-rate spikes. Do not add
request bodies or user content to logs.

## Metrics

`GET /api/v1/metrics` returns Prometheus text. When `METRICS_TOKEN` is set, the
endpoint requires `Authorization: Bearer <token>`. Production startup requires
the token.

Exposed series:

- `kuroha_http_requests_total{method,route,status}`
- `kuroha_http_request_duration_seconds` histogram by method, route, status
- `kuroha_process_uptime_seconds`
- `kuroha_process_resident_memory_bytes`
- `kuroha_process_heap_used_bytes`

Metrics are process-local. With multiple API instances, scrape each instance or
aggregate at the monitoring layer.

Example scrape config:

```yaml
scrape_configs:
  - job_name: kuroha-api
    metrics_path: /api/v1/metrics
    authorization:
      credentials_file: /etc/prometheus/kuroha-metrics-token
    static_configs:
      - targets: ['api-1.internal:3001', 'api-2.internal:3001']
```

## Alerts

Loaded from `deploy/observability/alerts.yml`:

| Alert | Condition | Meaning |
|---|---|---|
| `KurohaApiDown` | `up == 0` for 2m | Scrape target unreachable |
| `KurohaReadinessFailing` | readiness probe fails for 2m | Database or dependency unavailable |
| `KurohaServerErrorRate` | 5xx share > 2% for 10m | Application or dependency errors |
| `KurohaLatencyP95High` | p95 > 500 ms for 10m | Degraded latency |
| `KurohaMemoryHigh` | resident memory > 1 GiB for 15m | Possible leak or load |
| `KurohaMetricsMissing` | metrics endpoint absent | Observability gap |

Thresholds are starting points, not tuned production SLOs. Tune after staging
measurement and owner approval.

## Dashboards to build

1. Availability: request rate, error rate, readiness, instance count.
2. Latency: p50/p95/p99 by route, compare against the approved threshold.
3. Database: connections, slow queries, replication lag, disk, backup age.
4. Auth: sign-in failures, MFA challenges, rate-limit rejections.
5. Platform: support access grants, audit-chain status, feedback queue age.
6. Infrastructure: CPU, memory, restarts, certificate expiry.

## Audit-chain verification

`pnpm --filter @kuroha/api audit:verify` prints JSON and exits non-zero when the
chain is broken. Run hourly in production and on every release. A broken chain is
a security incident: freeze privileged changes, preserve the database, and follow
`docs/runbooks/database-restore.md` only after investigation.

## CSP violation reports

`POST /api/csp-report` accepts browser reports as `application/csp-report`,
`application/reports+json`, or `application/json`, rejects bodies over 8 KB, and
logs one JSON line per event:

```json
{"event":"csp.violation","documentUri":"...","violatedDirective":"...","effectiveDirective":"...","blockedUri":"...","disposition":"...","sourceFile":"...","lineNumber":"..."}
```

Reports are not stored. Add a log-pipeline rule and a dashboard for repeated
violations before launch; a steady stream means the policy or the application is
wrong.

## Missing

- Distributed tracing across web, API, and worker.
- Queue and worker job metrics (no queue exists).
- Client-side error and Core Web Vitals reporting.
- Paging destination, escalation policy, and on-call ownership.
- Log retention and access policy approval.
