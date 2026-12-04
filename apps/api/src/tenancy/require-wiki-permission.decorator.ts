import { SetMetadata } from '@nestjs/common';

import type { WikiPermission } from './tenancy.types';

export const WIKI_PERMISSION_KEY = 'kuroha:wiki-permission';

export const RequireWikiPermission = (permission: WikiPermission) =>
  SetMetadata(WIKI_PERMISSION_KEY, permission);
