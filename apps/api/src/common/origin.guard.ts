import {
  ForbiddenException,
  Inject,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import type { Request } from 'express';

import type { ApiEnv } from '@kuroha/contracts';

import { API_ENV } from '../config/config.module';

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

@Injectable()
export class OriginGuard implements CanActivate {
  constructor(@Inject(API_ENV) private readonly env: ApiEnv) {}

  canActivate(context: ExecutionContext): boolean {
    const request = context.switchToHttp().getRequest<Request>();

    if (SAFE_METHODS.has(request.method.toUpperCase())) {
      return true;
    }

    const fetchSite = request.header('sec-fetch-site');
    if (fetchSite === 'cross-site') {
      throw new ForbiddenException({
        code: 'ORIGIN_NOT_ALLOWED',
        message: 'Cross-site requests are not allowed.',
      });
    }

    const origin = request.header('origin');
    if (origin && origin !== this.env.WEB_ORIGIN) {
      throw new ForbiddenException({
        code: 'ORIGIN_NOT_ALLOWED',
        message: 'The request origin is not allowed.',
      });
    }

    return true;
  }
}
