import { NextResponse, type NextRequest } from 'next/server';

const RESERVED_LOCAL_HOSTS = new Set([
  'www',
  'api',
  'admin',
  'auth',
  'static',
  'assets',
  'mail',
  'support',
  'status',
  'app',
  'dashboard',
  'docs',
  'help',
  'blog',
  'cdn',
  'media',
]);

const isProduction = process.env.NODE_ENV === 'production';

function apiOrigin(): string {
  const value = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://localhost:3001/api/v1';
  try {
    return new URL(value).origin;
  } catch {
    return 'http://localhost:3001';
  }
}

function appOrigin(): string {
  const value = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
  try {
    return new URL(value).origin;
  } catch {
    return 'http://localhost:3000';
  }
}

function buildContentSecurityPolicy(nonce: string): string {
  // The browser authenticates against the canonical app origin even when the
  // page is rendered on a Wiki subdomain, so connect-src must name it.
  const connectSources = ["'self'", appOrigin(), apiOrigin()];
  if (!isProduction) {
    connectSources.push('ws:', 'wss:');
  }

  return [
    "default-src 'self'",
    // A per-request nonce lets Next.js bootstrap scripts run without
    // 'unsafe-inline'. Development still needs eval for React Refresh.
    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'${isProduction ? '' : " 'unsafe-eval'"}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data: blob:",
    "media-src 'self' blob:",
    "font-src 'self' data:",
    `connect-src ${[...new Set(connectSources)].join(' ')}`,
    "worker-src 'self' blob:",
    "manifest-src 'self'",
    "object-src 'none'",
    "frame-src 'none'",
    "frame-ancestors 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    'report-uri /api/csp-report',
    ...(isProduction ? ['upgrade-insecure-requests'] : []),
  ].join('; ');
}

function withSecurityHeaders(response: NextResponse, nonce: string): NextResponse {
  response.headers.set(
    isProduction ? 'Content-Security-Policy' : 'Content-Security-Policy-Report-Only',
    buildContentSecurityPolicy(nonce),
  );
  return response;
}

function isLocalWikiRewrite(request: NextRequest): string | null {
  if (isProduction) {
    return null;
  }

  const host = request.headers.get('host')?.split(':')[0]?.toLowerCase() ?? '';
  const suffix = '.localhost';
  if (!host.endsWith(suffix)) {
    return null;
  }

  const slug = host.slice(0, -suffix.length);
  if (!slug || slug.includes('.') || RESERVED_LOCAL_HOSTS.has(slug)) {
    return null;
  }

  if (request.nextUrl.pathname !== '/') {
    return null;
  }

  return slug;
}

export function middleware(request: NextRequest) {
  const nonce = btoa(crypto.randomUUID());
  const contentSecurityPolicy = buildContentSecurityPolicy(nonce);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-nonce', nonce);
  // Next.js reads the nonce from this request header and applies it to its own
  // script tags.
  requestHeaders.set('Content-Security-Policy', contentSecurityPolicy);

  const slug = isLocalWikiRewrite(request);
  if (slug) {
    const url = request.nextUrl.clone();
    url.pathname = `/w/${slug}`;
    return withSecurityHeaders(
      NextResponse.rewrite(url, { request: { headers: requestHeaders } }),
      nonce,
    );
  }

  return withSecurityHeaders(NextResponse.next({ request: { headers: requestHeaders } }), nonce);
}

export const config = {
  matcher: [
    // Skip API routes, Next.js internals, and static assets so auth, media, and
    // prebuilt files are not delayed by nonce generation.
    '/((?!api|_next/static|_next/image|favicon.ico|sitemap.xml|robots.txt|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico|css|js|txt|xml|woff|woff2)$).*)',
  ],
};
