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

export function middleware(request: NextRequest) {
  if (process.env.NODE_ENV === 'production') {
    return NextResponse.next();
  }

  const host = request.headers.get('host')?.split(':')[0]?.toLowerCase() ?? '';
  const suffix = '.localhost';
  if (!host.endsWith(suffix)) {
    return NextResponse.next();
  }

  const slug = host.slice(0, -suffix.length);
  if (!slug || slug.includes('.') || RESERVED_LOCAL_HOSTS.has(slug)) {
    return NextResponse.next();
  }

  if (request.nextUrl.pathname !== '/') {
    return NextResponse.next();
  }

  const url = request.nextUrl.clone();
  url.pathname = `/w/${slug}`;
  return NextResponse.rewrite(url);
}

export const config = {
  matcher: ['/'],
};
