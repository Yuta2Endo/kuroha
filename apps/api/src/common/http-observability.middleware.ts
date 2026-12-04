import type { NextFunction, Request, Response } from 'express';

import { recordHttpRequest } from '../observability/metrics';

export function httpObservabilityMiddleware(
  request: Request,
  response: Response,
  next: NextFunction,
): void {
  const startedAt = process.hrtime.bigint();

  response.on('finish', () => {
    const durationMs = Number(process.hrtime.bigint() - startedAt) / 1_000_000;
    // Use the matched route pattern to keep label cardinality bounded. Unmatched
    // requests would otherwise create one label per requested path.
    const route = request.route?.path ?? 'unmatched';
    recordHttpRequest(request.method, route, response.statusCode, durationMs);
    if (process.env.NODE_ENV !== 'test') {
      process.stdout.write(
        `${JSON.stringify({
          event: 'http.request',
          requestId: request.requestId,
          method: request.method,
          route,
          status: response.statusCode,
          durationMs: Number(durationMs.toFixed(2)),
        })}\n`,
      );
    }
  });

  next();
}
