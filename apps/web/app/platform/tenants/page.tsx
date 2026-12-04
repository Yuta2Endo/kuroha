import type { Metadata } from 'next';

import { TenantAdmin } from '@/components/platform/tenant-admin';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Platform tenants',
  description: 'Review tenants and apply lifecycle actions.',
  path: '/platform/tenants',
});

export default function PlatformTenantsPage() {
  return <TenantAdmin />;
}
