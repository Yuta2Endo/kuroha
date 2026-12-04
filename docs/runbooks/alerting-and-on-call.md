# Alerting and on-call

This runbook defines what to alert on and how a responder should act. It is a
local design, not a live paging configuration. Recipients, paging providers, and
escalation contacts do not exist yet and require an owner decision.

Alert rules live in `deploy/observability/alerts.yml` and assume Prometheus
scrapes `GET /api/v1/metrics` and probes `GET /api/v1/health/ready`.

## Signals and meaning

| Alert | Condition | Meaning | First action |
|---|---|---|---|
| `KurohaApiDown` | `up == 0` for 2m | The scrape target is unreachable | Check the process, container, and last logs |
| `KurohaReadinessFailing` | readiness probe failing for 2m | The API cannot reach PostgreSQL | Check database availability and connection limits |
| `KurohaServerErrorRate` | 5xx above 2% for 10m | Requests are failing | Read structured request logs for failing routes |
| `KurohaLatencyP95High` | p95 above 500 ms for 10m | Requests are slow | Check database load, pool saturation, and host CPU |
| `KurohaMemoryHigh` | resident memory above 1 GiB for 15m | Possible leak or load spike | Capture a heap profile before restarting if possible |
| `KurohaMetricsMissing` | no metrics scrape for 5m | Observability is broken | Fix scraping; do not assume the API is healthy |

Thresholds are starting points for a staging environment. They are not tuned
against production traffic and must be reviewed with real baselines.

The audit hash chain is verified by `pnpm --filter @kuroha/api audit:verify` in
CI and can be scheduled in operations. A failed verification is a SEV-1
integrity incident even though it is not a Prometheus metric.

## Response sequence

1. Acknowledge the alert and open an incident log with the start time.
2. Confirm scope with `/api/v1/health` and `/api/v1/health/ready`.
3. Preserve evidence: do not delete logs or restart repeatedly without capturing
   the current state.
4. Mitigate using the matching runbook:
   - availability: `rollback-forward-fix.md`;
   - database: `database-restore.md`;
   - credentials: `compromised-account.md` or `leaked-secret.md`;
   - tenant abuse: `tenant-suspension.md`;
   - domain/TLS: `domain-tls-failure.md`;
   - search: `search-index-rebuild.md`;
   - jobs: `queue-poison.md`.
5. Communicate with `incident-communication.md` on the severity cadence.
6. After mitigation, verify readiness, error rate, and the audit chain.
7. Record follow-up owners and due dates.

## Ownership still required

- Named primary and secondary responders.
- A paging provider and delivery test.
- A status page or customer communication channel.
- Approved thresholds based on staging baselines.
- A decision on whether the worker heartbeat and job failures alert separately
  once a real queue exists.
