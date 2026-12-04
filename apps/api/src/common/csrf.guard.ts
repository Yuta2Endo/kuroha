import { timingSafeEqual } from 'node:crypto';

import {
  ForbiddenException,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

import { CSRF_COOKIE, CSRF_HEADER, SESSION_COOKIE, readCookie } from '../auth/auth.cookies';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class CsrfGuard implements CanActivate {
  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (SAFE_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    // Public auth endpoints have no session yet and are protected by OriginGuard.
    if (!readCookie(request, SESSION_COOKIE)) {
      return true;
    }

    const cookieToken = readCookie(request, CSRF_COOKIE);
    const headerToken = request.header(CSRF_HEADER);

    if (!cookieToken || !headerToken || !tokensMatch(cookieToken, headerToken)) {
      throw new ForbiddenException({
        code: 'CSRF_INVALID',
        message: 'The CSRF token is missing or invalid.',
      });
    }

    return true;
  }
}

function tokensMatch(left: string, right: string): boolean {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) {
    return false;
  }

  return timingSafeEqual(leftBuffer, rightBuffer);
}
