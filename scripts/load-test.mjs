import { writeFileSync } from 'node:fs';

const baseUrl = (process.env.LOAD_BASE_URL ?? 'http://localhost:3001/api/v1').replace(/\/$/, '');
const durationSeconds = Number(process.env.LOAD_DURATION_SECONDS ?? 10);
const concurrency = Number(process.env.LOAD_CONCURRENCY ?? 20);
const timeoutMs = Number(process.env.LOAD_TIMEOUT_MS ?? 5000);
const paths = (
  process.env.LOAD_PATHS ?? '/health,/health/ready,/public/features,/public/search?q=anime'
)
  .split(',')
  .map((entry) => entry.trim())
  .filter(Boolean);
const maxErrorRate = Number(process.env.LOAD_MAX_ERROR_RATE ?? 0.05);
const maxP95Ms = Number(process.env.LOAD_MAX_P95_MS ?? 1000);
const reportPath = process.env.LOAD_REPORT_PATH;

if (
  !Number.isFinite(durationSeconds) ||
  !Number.isFinite(concurrency) ||
  durationSeconds <= 0 ||
  concurrency <= 0
) {
  console.error('LOAD_DURATION_SECONDS and LOAD_CONCURRENCY must be positive numbers.');
  process.exit(1);
}

const stopAt = Date.now() + durationSeconds * 1000;
const latencies = [];
const statuses = new Map();
let errors = 0;

async function worker(workerIndex) {
  let requestIndex = workerIndex;
  while (Date.now() < stopAt) {
    const requestPath = paths[requestIndex % paths.length];
    requestIndex += 1;
    const startedAt = performance.now();
    try {
      const response = await fetch(`${baseUrl}${requestPath}`, {
        signal: AbortSignal.timeout(timeoutMs),
        headers: { 'user-agent': 'kuroha-load-test' },
      });
      await response.arrayBuffer();
      const elapsed = performance.now() - startedAt;
      latencies.push(elapsed);
      const key = `${response.status} ${requestPath.split('?')[0]}`;
      statuses.set(key, (statuses.get(key) ?? 0) + 1);
      if (response.status >= 500) {
        errors += 1;
      }
    } catch {
      errors += 1;
      latencies.push(performance.now() - startedAt);
      const key = `error ${requestPath.split('?')[0]}`;
      statuses.set(key, (statuses.get(key) ?? 0) + 1);
    }
  }
}

const startedAt = Date.now();
await Promise.all(Array.from({ length: concurrency }, (_, index) => worker(index)));
const elapsedSeconds = (Date.now() - startedAt) / 1000;

const sorted = [...latencies].sort((a, b) => a - b);
function percentile(value) {
  if (sorted.length === 0) return 0;
  const index = Math.min(sorted.length - 1, Math.ceil((value / 100) * sorted.length) - 1);
  return sorted[index];
}

const total = latencies.length;
const errorRate = total === 0 ? 1 : errors / total;
const p95 = percentile(95);
const summary = {
  event: 'load.test',
  baseUrl,
  durationSeconds,
  concurrency,
  paths,
  total,
  errors,
  errorRate: Number(errorRate.toFixed(4)),
  requestsPerSecond: Number((total / elapsedSeconds).toFixed(2)),
  latencyMs: {
    min: Number((sorted[0] ?? 0).toFixed(2)),
    p50: Number(percentile(50).toFixed(2)),
    p95: Number(p95.toFixed(2)),
    p99: Number(percentile(99).toFixed(2)),
    max: Number((sorted[sorted.length - 1] ?? 0).toFixed(2)),
  },
  statuses: Object.fromEntries([...statuses.entries()].sort()),
  thresholds: { maxErrorRate, maxP95Ms },
  passed: errorRate <= maxErrorRate && p95 <= maxP95Ms,
  completedAt: new Date().toISOString(),
};

console.log(JSON.stringify(summary, null, 2));
if (reportPath) {
  writeFileSync(reportPath, `${JSON.stringify(summary, null, 2)}\n`);
}
if (!summary.passed) {
  process.exitCode = 1;
}
