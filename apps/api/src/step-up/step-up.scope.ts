import { PLATFORM_PERMISSIONS } from '@kuroha/contracts';

import { WIKI_PERMISSIONS } from '../tenancy/tenancy.types';

export const STEP_UP_WILDCARD_SCOPE = '*' as const;

export const STEP_UP_SCOPES = [...PLATFORM_PERMISSIONS, ...WIKI_PERMISSIONS] as const;

export type StepUpScope = (typeof STEP_UP_SCOPES)[number];

const STEP_UP_SCOPE_SET: ReadonlySet<string> = new Set(STEP_UP_SCOPES);

export function isStepUpScope(value: string): value is StepUpScope {
  return STEP_UP_SCOPE_SET.has(value);
}
