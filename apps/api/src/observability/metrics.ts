type HttpSeries = {
  method: string;
  route: string;
  status: string;
  count: number;
  totalMs: number;
  buckets: number[];
};

const BUCKETS = [0.01, 0.025, 0.05, 0.1, 0.25, 0.5, 1, 2.5, 5];
const series = new Map<string, HttpSeries>();

function seriesKey(method: string, route: string, status: string): string {
  return `${method}\u0000${route}\u0000${status}`;
}

export function recordHttpRequest(
  method: string,
  route: string,
  status: number,
  durationMs: number,
): void {
  const statusLabel = String(status);
  const key = seriesKey(method, route, statusLabel);
  const entry = series.get(key) ?? {
    method,
    route,
    status: statusLabel,
    count: 0,
    totalMs: 0,
    buckets: BUCKETS.map(() => 0),
  };
  entry.count += 1;
  entry.totalMs += durationMs;
  const seconds = durationMs / 1000;
  for (let index = 0; index < BUCKETS.length; index += 1) {
    if (seconds <= BUCKETS[index]!) {
      entry.buckets[index] = (entry.buckets[index] ?? 0) + 1;
    }
  }
  series.set(key, entry);
}

function escapeLabel(value: string): string {
  return value.replaceAll('\\', '\\\\').replaceAll('"', '\\"').replaceAll('\n', '\\n');
}

export function renderMetrics(): string {
  const lines: string[] = [
    '# HELP kuroha_http_requests_total Total HTTP requests by method, route, and status.',
    '# TYPE kuroha_http_requests_total counter',
  ];
  for (const entry of series.values()) {
    const labels = `method="${escapeLabel(entry.method)}",route="${escapeLabel(entry.route)}",status="${escapeLabel(entry.status)}"`;
    lines.push(`kuroha_http_requests_total{${labels}} ${entry.count}`);
  }

  lines.push(
    '# HELP kuroha_http_request_duration_seconds HTTP request duration in seconds.',
    '# TYPE kuroha_http_request_duration_seconds histogram',
  );
  for (const entry of series.values()) {
    const labels = `method="${escapeLabel(entry.method)}",route="${escapeLabel(entry.route)}",status="${escapeLabel(entry.status)}"`;
    let cumulative = 0;
    for (let index = 0; index < BUCKETS.length; index += 1) {
      cumulative += entry.buckets[index] ?? 0;
      lines.push(
        `kuroha_http_request_duration_seconds_bucket{${labels},le="${BUCKETS[index]}"} ${cumulative}`,
      );
    }
    lines.push(`kuroha_http_request_duration_seconds_bucket{${labels},le="+Inf"} ${entry.count}`);
    lines.push(
      `kuroha_http_request_duration_seconds_sum{${labels}} ${entry.totalMs / 1000}`,
      `kuroha_http_request_duration_seconds_count{${labels}} ${entry.count}`,
    );
  }

  lines.push(
    '# HELP kuroha_process_uptime_seconds Process uptime in seconds.',
    '# TYPE kuroha_process_uptime_seconds gauge',
    `kuroha_process_uptime_seconds ${process.uptime()}`,
    '# HELP kuroha_process_resident_memory_bytes Resident memory size in bytes.',
    '# TYPE kuroha_process_resident_memory_bytes gauge',
    `kuroha_process_resident_memory_bytes ${process.memoryUsage().rss}`,
    '# HELP kuroha_process_heap_used_bytes V8 heap used in bytes.',
    '# TYPE kuroha_process_heap_used_bytes gauge',
    `kuroha_process_heap_used_bytes ${process.memoryUsage().heapUsed}`,
  );

  return `${lines.join('\n')}\n`;
}

export function resetHttpMetrics(): void {
  series.clear();
}
