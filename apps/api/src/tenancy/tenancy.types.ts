export const WIKI_STATUSES = [
  'draft',
  'active',
  'suspended',
  'archived',
  'deletion_pending',
  'deleted',
] as const;
export type WikiStatus = (typeof WIKI_STATUSES)[number];

export const WIKI_VISIBILITIES = ['public', 'unlisted', 'private'] as const;
export type WikiVisibility = (typeof WIKI_VISIBILITIES)[number];

export const WIKI_ROLES = ['owner', 'admin', 'editor', 'moderator', 'member'] as const;
export type WikiRole = (typeof WIKI_ROLES)[number];

export const WIKI_PERMISSIONS = [
  'wiki:read',
  'wiki:update',
  'wiki:manage_members',
  'wiki:manage_domains',
  'wiki:manage_lifecycle',
  'wiki:audit_read',
  'wiki:export',
  'page:read',
  'page:create',
  'page:update',
  'page:submit',
  'page:review',
  'page:publish',
  'page:archive',
  'media:read',
  'media:upload',
  'media:manage',
  'search:reindex',
  'community:read',
  'community:post',
  'community:moderate',
  'community:settings',
] as const;
export type WikiPermission = (typeof WIKI_PERMISSIONS)[number];

export type WikiSummary = {
  id: string;
  slug: string;
  name: string;
  description: string;
  visibility: WikiVisibility;
  status: WikiStatus;
  ownerUserId: string;
  defaultLocale: string;
  createdAt: string;
  updatedAt: string;
};

export type WikiDomainSummary = {
  id: string;
  wikiId: string;
  hostname: string;
  verificationStatus: 'pending' | 'verified' | 'failed';
  tlsStatus: 'pending' | 'active' | 'failed';
  isPrimary: boolean;
  verifiedAt: string | null;
  createdAt: string;
};

export type WikiMemberSummary = {
  userId: string;
  email: string;
  displayName: string;
  status: 'invited' | 'active' | 'suspended';
  roles: WikiRole[];
  joinedAt: string;
};

export type TenantContext =
  | {
      kind: 'portal';
      hostname: string;
    }
  | {
      kind: 'wiki';
      hostname: string;
      wiki: WikiSummary;
    };

export type WikiAccess = {
  wiki: WikiSummary;
  roles: WikiRole[];
  permissions: WikiPermission[];
};

export type WikiRequest = {
  wikiAccess?: WikiAccess;
};
