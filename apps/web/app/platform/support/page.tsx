import type { Metadata } from 'next';

import { SupportAccessAdmin } from '@/components/platform/support-access-admin';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Support access',
  description: 'Grant and revoke time-boxed tenant support access.',
  path: '/platform/support',
});

export default function PlatformSupportPage() {
  return <SupportAccessAdmin />;
}
