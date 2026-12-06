import type { Metadata } from 'next';

import { TenantDetail } from '@/components/platform/tenant-detail';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Tenant detail',
  description: 'Review a tenant, its domains, audit history, and flag overrides.',
  path: '/platform/tenants',
});

export default async function PlatformTenantPage({
  params,
}: {
  params: Promise<{ wikiId: string }>;
}) {
  const { wikiId } = await params;
  const locale = await getLocale();
  return <TenantDetail wikiId={wikiId} locale={locale} />;
}
