import { createParamDecorator, type ExecutionContext } from '@nestjs/common';

import type { WikiAccess } from './tenancy.types';

export const CurrentWikiAccess = createParamDecorator(
  (_data: unknown, context: ExecutionContext): WikiAccess => {
    const request = context.switchToHttp().getRequest<{ wikiAccess?: WikiAccess }>();
    if (!request.wikiAccess) {
      throw new Error('WikiAccess is missing. Is WikiPermissionGuard applied?');
    }
    return request.wikiAccess;
  },
);
