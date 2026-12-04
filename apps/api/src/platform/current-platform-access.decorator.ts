import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { PlatformAccess } from '@kuroha/contracts';

import type { PlatformRequest } from './platform.types';

export const CurrentPlatformAccess = createParamDecorator(
  (_data: unknown, context: ExecutionContext): PlatformAccess => {
    const request = context.switchToHttp().getRequest<PlatformRequest>();
    if (!request.platformAccess) {
      throw new Error('PlatformPermissionGuard must run before CurrentPlatformAccess.');
    }
    return request.platformAccess;
  },
);
