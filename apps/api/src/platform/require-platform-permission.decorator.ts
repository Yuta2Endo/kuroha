import { SetMetadata } from '@nestjs/common';

import type { PlatformPermission } from '@kuroha/contracts';

export const PLATFORM_PERMISSION_KEY = 'platform_permission';

export const RequirePlatformPermission = (permission: PlatformPermission) =>
  SetMetadata(PLATFORM_PERMISSION_KEY, permission);
