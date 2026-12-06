import type { Metadata } from 'next';

import { SupportAccessAdmin } from '@/components/platform/support-access-admin';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Support access',
  description: 'Grant and revoke time-boxed tenant support access.',
  path: '/platform/support',
});

export default async function PlatformSupportPage() {
  const locale = await getLocale();
  return <SupportAccessAdmin locale={locale} />;
}
