const MAX_REPORT_BYTES = 8 * 1024;
const MAX_FIELD_LENGTH = 512;
const MAX_REPORTS_PER_REQUEST = 10;
const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 60;
const RATE_LIMIT_MAX_KEYS = 5_000;

const ACCEPTED_MEDIA_TYPES = new Set([
  'application/csp-report',
  'application/reports+json',
  'application/json',
]);

const BARE_BLOCKED_URIS = new Set([
  'inline',
  'eval',
  'self',
  'none',
  'data',
  'blob',
  'unsafe-inline',
  'unsafe-eval',
  'wasm-eval',
]);

type CspReport = Record<string, unknown>;
type RateLimitEntry = { count: number; resetAt: number };

const rateLimits = new Map<string, RateLimitEntry>();

function response(status: number): Response {
  return new Response(null, {
    status,
    headers: { 'Cache-Control': 'no-store' },
  });
}

function mediaType(contentType: string): string {
  return contentType.split(';', 1)[0]?.trim().toLowerCase() ?? '';
}

function sanitize(value: unknown): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value
    .replace(/[\u0000-\u001f\u007f]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_FIELD_LENGTH);
}

function sanitizeNumber(value: unknown): string {
  if (typeof value === 'number' && Number.isFinite(value)) {
    return String(value);
  }
  return sanitize(value);
}

function redactUri(value: unknown): string {
  const raw = sanitize(value);
  if (!raw) {
    return '';
  }
  const lower = raw.toLowerCase();
  if (BARE_BLOCKED_URIS.has(lower) || lower.startsWith('data:') || lower.startsWith('blob:')) {
    return lower.startsWith('data:') || lower.startsWith('blob:')
      ? lower.split(':', 1)[0] + ':'
      : raw;
  }

  try {
    const url = new URL(raw);
    if (url.protocol === 'http:' || url.protocol === 'https:') {
      return `${url.origin}${url.pathname}`.slice(0, MAX_FIELD_LENGTH);
    }
    return `${url.protocol}`.slice(0, MAX_FIELD_LENGTH);
  } catch {
    // Relative paths and non-URL directives: strip any query or fragment.
    return raw.split(/[?#]/, 1)[0]?.slice(0, MAX_FIELD_LENGTH) ?? '';
  }
}

function normalizeEntry(entry: unknown): CspReport[] {
  if (!entry || typeof entry !== 'object' || Array.isArray(entry)) {
    return [];
  }
  const object = entry as Record<string, unknown>;
  const legacy = object['csp-report'];
  if (legacy && typeof legacy === 'object' && !Array.isArray(legacy)) {
    return [legacy as CspReport];
  }
  const body = object.body;
  if (body && typeof body === 'object' && !Array.isArray(body)) {
    return [body as CspReport];
  }
  return [object];
}

function normalizePayload(payload: unknown): CspReport[] | null {
  if (Array.isArray(payload)) {
    return payload.flatMap(normalizeEntry).slice(0, MAX_REPORTS_PER_REQUEST);
  }
  if (!payload || typeof payload !== 'object') {
    return null;
  }
  const reports = normalizeEntry(payload);
  return reports.length > 0 ? reports.slice(0, MAX_REPORTS_PER_REQUEST) : null;
}

function clientKey(request: Request): string {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',', 1)[0]?.trim();
  return forwarded || request.headers.get('x-real-ip')?.trim() || 'unknown';
}

function isRateLimited(key: string, now = Date.now()): boolean {
  const existing = rateLimits.get(key);
  if (!existing || existing.resetAt <= now) {
    if (rateLimits.size >= RATE_LIMIT_MAX_KEYS) {
      for (const [entryKey, entry] of rateLimits) {
        if (entry.resetAt <= now) {
          rateLimits.delete(entryKey);
        }
      }
      if (rateLimits.size >= RATE_LIMIT_MAX_KEYS) {
        rateLimits.clear();
      }
    }
    rateLimits.set(key, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return false;
  }

  existing.count += 1;
  return existing.count > RATE_LIMIT_MAX_REQUESTS;
}

export async function POST(request: Request): Promise<Response> {
  if (!ACCEPTED_MEDIA_TYPES.has(mediaType(request.headers.get('content-type') ?? ''))) {
    return response(415);
  }

  if (isRateLimited(clientKey(request))) {
    // Drop quietly: a browser receiving an error may retry and amplify load.
    return response(204);
  }

  const declaredLength = Number(request.headers.get('content-length') ?? '');
  if (Number.isFinite(declaredLength) && declaredLength > MAX_REPORT_BYTES) {
    return response(413);
  }

  const text = await request.text();
  if (new TextEncoder().encode(text).byteLength > MAX_REPORT_BYTES) {
    return response(413);
  }

  let payload: unknown;
  try {
    payload = JSON.parse(text);
  } catch {
    return response(400);
  }

  const reports = normalizePayload(payload);
  if (!reports) {
    return response(400);
  }

  for (const report of reports) {
    console.warn(
      JSON.stringify({
        event: 'csp.violation',
        documentUri: redactUri(report['document-uri']),
        violatedDirective: sanitize(report['violated-directive']),
        effectiveDirective: sanitize(report['effective-directive']),
        blockedUri: redactUri(report['blocked-uri']),
        disposition: sanitize(report.disposition),
        sourceFile: redactUri(report['source-file']),
        lineNumber: sanitizeNumber(report['line-number']),
      }),
    );
  }

  return response(204);
}
