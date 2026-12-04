import type { Metadata } from 'next';

import { AccessReviewAdmin } from '@/components/platform/access-review-admin';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Access review',
  description: 'Review platform staff, tenant ownership, and recent privileged activity.',
  path: '/platform/access-review',
});

export default function PlatformAccessReviewPage() {
  return <AccessReviewAdmin />;
}
