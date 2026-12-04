import type { Metadata } from 'next';

import { PlatformOverview } from '@/components/platform/platform-overview';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Platform overview',
  description: 'Tenant, audit, staff, and support access status.',
  path: '/platform',
});

export default function PlatformHomePage() {
  return <PlatformOverview />;
}
