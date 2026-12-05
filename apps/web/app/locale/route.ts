import { NextResponse } from 'next/server';

import { isLocale, localeCookieName } from '@/lib/i18n';

export async function POST(request: Request) {
  const form = await request.formData().catch(() => null);
  const value = form?.get('locale');
  const locale = isLocale(value) ? value : null;
  if (!locale) {
    return NextResponse.json({ error: 'Invalid locale' }, { status: 400 });
  }

  const base = new URL(request.url);
  const referer = request.headers.get('referer');
  const redirectTo = referer && referer.startsWith(base.origin) ? referer : new URL('/', base);
  const res = NextResponse.redirect(redirectTo, 303);
  res.cookies.set(localeCookieName, locale, {
    path: '/',
    maxAge: 60 * 60 * 24 * 365,
    sameSite: 'lax',
    secure: process.env.NODE_ENV === 'production',
  });
  return res;
}
