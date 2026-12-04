import type { NextFunction, Request, RequestHandler, Response } from 'express';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

function normalizeOrigin(value: string): string | null {
  try {
    const url = new URL(value);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') {
      return null;
    }
    return url.origin;
  } catch {
    return null;
  }
}

type OriginGuardOptions = {
  allowedOrigins: string[];
  allowLocalSubdomains: boolean;
};

/**
 * Rejects state-changing browser requests whose Origin is not a trusted portal
 * origin. Requests without an Origin header (server-to-server, CLI, tests) are
 * allowed because the session cookie still requires an explicit credential.
 * SameSite=Lax remains the primary browser control; this is defense in depth.
 */
export function createOriginGuardMiddleware(options: OriginGuardOptions): RequestHandler {
  const allowed = new Set(
    options.allowedOrigins
      .map((origin) => normalizeOrigin(origin))
      .filter((origin): origin is string => origin !== null),
  );
  const primary = options.allowedOrigins[0] ? new URL(options.allowedOrigins[0]) : null;

  return function originGuardMiddleware(
    request: Request,
    response: Response,
    next: NextFunction,
  ): void {
    if (SAFE_METHODS.has(request.method)) {
      next();
      return;
    }

    const originHeader = request.header('origin');
    if (!originHeader) {
      next();
      return;
    }

    const origin = normalizeOrigin(originHeader);
    if (origin && allowed.has(origin)) {
      next();
      return;
    }

    if (origin && options.allowLocalSubdomains && primary) {
      const parsed = new URL(origin);
      const isLocalHost = parsed.hostname === 'localhost' || parsed.hostname.endsWith('.localhost');
      if (isLocalHost && parsed.protocol === primary.protocol && parsed.port === primary.port) {
        next();
        return;
      }
    }

    response.status(403).json({
      error: {
        code: 'CSRF_ORIGIN_REJECTED',
        message: 'The request origin is not allowed.',
        requestId: request.requestId ?? 'unknown',
      },
    });
  };
}
