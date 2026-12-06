import type { Metadata } from 'next';

import { AuditExplorer } from '@/components/platform/audit-explorer';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Audit explorer',
  description: 'Search the append-only audit trail and verify its hash chain.',
  path: '/platform/audit',
});

export default async function PlatformAuditPage() {
  const locale = await getLocale();
  return <AuditExplorer locale={locale} />;
}
