import { createParamDecorator, UnauthorizedException, type ExecutionContext } from '@nestjs/common';
import type { Request } from 'express';

import type { AuthContext } from './auth.types';

export const CurrentAuth = createParamDecorator((_data: unknown, context: ExecutionContext) => {
  const request = context.switchToHttp().getRequest<Request>();

  if (!request.auth) {
    throw new UnauthorizedException({
      code: 'UNAUTHENTICATED',
      message: 'Sign in to continue.',
    });
  }

  return request.auth as AuthContext;
});
