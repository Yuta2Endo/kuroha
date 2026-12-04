import type { Metadata } from 'next';

import { AuditExplorer } from '@/components/platform/audit-explorer';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Audit explorer',
  description: 'Search the append-only audit trail and verify its hash chain.',
  path: '/platform/audit',
});

export default function PlatformAuditPage() {
  return <AuditExplorer />;
}
