import type {
  PlatformAccess,
  PlatformPermission,
  PlatformRole,
  SupportAccessGrant,
  SupportAccessKind,
  SupportAccessReasonCode,
} from '@kuroha/contracts';

export const PLATFORM_ROLE_PERMISSIONS: Record<PlatformRole, PlatformPermission[]> = {
  platform_admin: [
    'platform:tenants_read',
    'platform:tenants_manage',
    'platform:support_access',
    'platform:audit_read',
    'platform:flags_manage',
    'platform:staff_manage',
    'platform:access_review',
    'platform:feedback_manage',
  ],
  support: [
    'platform:tenants_read',
    'platform:support_access',
    'platform:audit_read',
    'platform:feedback_manage',
  ],
  auditor: ['platform:audit_read', 'platform:access_review'],
};

export type PlatformRequest = {
  platformAccess?: PlatformAccess;
};

export type SupportGrantRow = {
  id: string;
  wiki_id: string;
  wiki_slug: string;
  wiki_name: string;
  granted_to_user_id: string;
  granted_to_email: string;
  granted_to_name: string;
  granted_by_user_id: string;
  granted_by_email: string;
  kind: SupportAccessKind;
  reason_code: SupportAccessReasonCode;
  reason_text: string;
  expires_at: Date;
  revoked_at: Date | null;
  created_at: Date;
};

export function mapSupportGrantRow(row: SupportGrantRow): SupportAccessGrant {
  return {
    id: row.id,
    wikiId: row.wiki_id,
    wikiSlug: row.wiki_slug,
    wikiName: row.wiki_name,
    grantedToUserId: row.granted_to_user_id,
    grantedToEmail: row.granted_to_email,
    grantedToName: row.granted_to_name,
    grantedByUserId: row.granted_by_user_id,
    grantedByEmail: row.granted_by_email,
    kind: row.kind,
    reasonCode: row.reason_code,
    reasonText: row.reason_text,
    expiresAt: row.expires_at.toISOString(),
    revokedAt: row.revoked_at ? row.revoked_at.toISOString() : null,
    active: row.revoked_at === null && row.expires_at.getTime() > Date.now(),
    createdAt: row.created_at.toISOString(),
  };
}
