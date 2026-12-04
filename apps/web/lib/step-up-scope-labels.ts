export const STEP_UP_SCOPE_LABELS: Record<string, string> = {
  'platform:tenants_read': 'view tenant details',
  'platform:tenants_manage': 'manage tenant lifecycle',
  'platform:support_access': 'manage support access',
  'platform:audit_read': 'review platform audit logs',
  'platform:flags_manage': 'manage feature flags',
  'platform:staff_manage': 'manage platform staff',
  'platform:access_review': 'review platform access',
  'platform:feedback_manage': 'triage beta feedback',
  'wiki:update': 'change Wiki settings',
  'wiki:manage_members': 'manage Wiki members',
  'wiki:manage_domains': 'manage Wiki domains',
  'wiki:manage_lifecycle': 'change the Wiki lifecycle',
  'wiki:export': 'export the Wiki archive',
  'page:review': 'review a page',
  'page:publish': 'publish a page',
  'media:manage': 'manage Wiki media',
  'search:reindex': 'rebuild the Wiki search index',
  'community:moderate': 'moderate community content',
  'community:settings': 'change community settings',
};

export function stepUpScopeLabel(scope: string): string {
  return STEP_UP_SCOPE_LABELS[scope] ?? 'perform this sensitive action';
}
