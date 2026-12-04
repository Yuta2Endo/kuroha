import type {
  FeatureFlag,
  FeatureFlagList,
  PlatformAccessReview,
  PlatformAuditActions,
  PlatformAuditList,
  PlatformAuditVerification,
  PlatformOverview,
  PlatformReview,
  PlatformSession,
  PlatformStaff,
  PlatformTenant,
  PlatformTenantDetail,
  PublicFeatures,
  SupportAccessGrant,
  SupportAccessList,
  SupportView,
} from '@kuroha/contracts';

import { API_BASE_URL, WikiApiError } from './wiki-api';

async function request<T>(path: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body !== undefined) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(`${API_BASE_URL}${path}`, {
    ...options,
    headers,
    credentials: 'include',
    cache: 'no-store',
  });

  if (response.status === 204) {
    return undefined as T;
  }

  const payload = (await response.json().catch(() => null)) as
    T | { error?: { code?: string; message?: string } } | null;
  if (!response.ok) {
    const error = payload as { error?: { code?: string; message?: string } } | null;
    throw new WikiApiError(
      error?.error?.message ?? 'The request could not be completed.',
      response.status,
      error?.error?.code ?? 'REQUEST_FAILED',
    );
  }
  return payload as T;
}

export function getPlatformSession(): Promise<PlatformSession> {
  return request('/platform/session');
}

export function getPlatformOverview(): Promise<PlatformOverview> {
  return request('/platform/overview');
}

export function listPlatformTenants(params: {
  status?: string;
  visibility?: string;
  q?: string;
}): Promise<PlatformTenant[]> {
  const query = new URLSearchParams();
  if (params.status) query.set('status', params.status);
  if (params.visibility) query.set('visibility', params.visibility);
  if (params.q) query.set('q', params.q);
  const suffix = query.size > 0 ? `?${query.toString()}` : '';
  return request(`/platform/tenants${suffix}`);
}

export function getPlatformTenant(wikiId: string): Promise<PlatformTenantDetail> {
  return request(`/platform/tenants/${wikiId}`);
}

export function applyTenantLifecycle(
  wikiId: string,
  input: { action: 'activate' | 'suspend' | 'archive'; reasonCode: string; reasonText: string },
): Promise<PlatformTenant> {
  return request(`/platform/tenants/${wikiId}/lifecycle`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function listPlatformAudit(params: {
  action?: string;
  actorUserId?: string;
  wikiId?: string;
  targetType?: string;
  from?: string;
  to?: string;
  cursor?: string;
  limit?: number;
}): Promise<PlatformAuditList> {
  const query = new URLSearchParams();
  for (const [key, value] of Object.entries(params)) {
    if (value !== undefined && value !== '') {
      query.set(key, String(value));
    }
  }
  const suffix = query.size > 0 ? `?${query.toString()}` : '';
  return request(`/platform/audit${suffix}`);
}

export function getPlatformAuditActions(): Promise<PlatformAuditActions> {
  return request('/platform/audit/actions');
}

export function verifyPlatformAudit(): Promise<PlatformAuditVerification> {
  return request('/platform/audit/verification');
}

export function getPlatformReview(): Promise<PlatformReview> {
  return request('/platform/access-review');
}

export function recordPlatformReview(notes: string): Promise<PlatformAccessReview> {
  return request('/platform/access-review', { method: 'POST', body: JSON.stringify({ notes }) });
}

export function listPlatformStaff(): Promise<PlatformStaff[]> {
  return request('/platform/staff');
}

export function grantPlatformStaff(email: string, role: string): Promise<PlatformStaff> {
  return request('/platform/staff', { method: 'POST', body: JSON.stringify({ email, role }) });
}

export function updatePlatformStaff(
  userId: string,
  input: { role?: string; status?: 'active' | 'suspended' | 'revoked' },
): Promise<PlatformStaff> {
  return request(`/platform/staff/${userId}`, { method: 'PATCH', body: JSON.stringify(input) });
}

export function listSupportAccess(): Promise<SupportAccessList> {
  return request('/platform/support-access');
}

export function grantSupportAccess(
  wikiId: string,
  input: {
    kind: 'standard' | 'break_glass';
    reasonCode: string;
    reasonText: string;
    durationMinutes: number;
    userId?: string;
  },
): Promise<SupportAccessGrant> {
  return request(`/platform/wikis/${wikiId}/support-access`, {
    method: 'POST',
    body: JSON.stringify(input),
  });
}

export function revokeSupportAccess(
  grantId: string,
  reasonText?: string,
): Promise<SupportAccessGrant> {
  return request(`/platform/support-access/${grantId}/revoke`, {
    method: 'POST',
    body: JSON.stringify({ reasonText }),
  });
}

export function getSupportView(wikiId: string): Promise<SupportView> {
  return request(`/platform/wikis/${wikiId}/support-view`);
}

export function listFeatureFlags(): Promise<FeatureFlagList> {
  return request('/platform/feature-flags');
}

export function createFeatureFlag(input: {
  key: string;
  name: string;
  description?: string;
  enabled?: boolean;
  rolloutPercentage?: number;
  isPublic?: boolean;
}): Promise<FeatureFlag> {
  return request('/platform/feature-flags', { method: 'POST', body: JSON.stringify(input) });
}

export function updateFeatureFlag(
  key: string,
  input: {
    name?: string;
    description?: string;
    enabled?: boolean;
    rolloutPercentage?: number;
    isPublic?: boolean;
  },
): Promise<FeatureFlag> {
  return request(`/platform/feature-flags/${encodeURIComponent(key)}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  });
}

export function setFeatureFlagOverride(
  key: string,
  wikiId: string,
  enabled: boolean,
): Promise<FeatureFlag> {
  return request(`/platform/feature-flags/${encodeURIComponent(key)}/overrides/${wikiId}`, {
    method: 'PUT',
    body: JSON.stringify({ enabled }),
  });
}

export function removeFeatureFlagOverride(key: string, wikiId: string): Promise<void> {
  return request(`/platform/feature-flags/${encodeURIComponent(key)}/overrides/${wikiId}`, {
    method: 'DELETE',
  });
}

export async function getPublicFeatures(wiki?: string): Promise<PublicFeatures> {
  const suffix = wiki ? `?wiki=${encodeURIComponent(wiki)}` : '';
  return request(`/public/features${suffix}`);
}
