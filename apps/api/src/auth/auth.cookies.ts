import type { CookieOptions, Request, Response } from 'express';

export const SESSION_COOKIE = 'kuroha_session';
export const CSRF_COOKIE = 'kuroha_csrf';
export const CSRF_HEADER = 'x-csrf-token';

export type AuthCookieOptions = {
  secure: boolean;
  domain?: string;
  maxAgeMs: number;
};

export function readCookie(request: Request, name: string): string | undefined {
  const header = request.headers.cookie;
  if (!header) {
    return undefined;
  }

  for (const part of header.split(';')) {
    const separator = part.indexOf('=');
    if (separator < 0) {
      continue;
    }

    if (part.slice(0, separator).trim() === name) {
      const rawValue = part.slice(separator + 1).trim();
      try {
        return decodeURIComponent(rawValue);
      } catch {
        return rawValue;
      }
    }
  }

  return undefined;
}

export function sessionCookieOptions(options: AuthCookieOptions): CookieOptions {
  return {
    httpOnly: true,
    secure: options.secure,
    sameSite: 'lax',
    path: '/',
    domain: options.domain,
    maxAge: options.maxAgeMs,
  };
}

export function csrfCookieOptions(options: AuthCookieOptions): CookieOptions {
  return {
    httpOnly: false,
    secure: options.secure,
    sameSite: 'lax',
    path: '/',
    domain: options.domain,
    maxAge: options.maxAgeMs,
  };
}

export function setSessionCookie(
  response: Response,
  token: string,
  options: AuthCookieOptions,
): void {
  response.cookie(SESSION_COOKIE, token, sessionCookieOptions(options));
}

export function clearSessionCookie(response: Response, options: AuthCookieOptions): void {
  response.clearCookie(SESSION_COOKIE, {
    ...sessionCookieOptions(options),
    maxAge: undefined,
  });
}

export function setCsrfCookie(response: Response, token: string, options: AuthCookieOptions): void {
  response.cookie(CSRF_COOKIE, token, csrfCookieOptions(options));
}

export function clearCsrfCookie(response: Response, options: AuthCookieOptions): void {
  response.clearCookie(CSRF_COOKIE, {
    ...csrfCookieOptions(options),
    maxAge: undefined,
  });
}
