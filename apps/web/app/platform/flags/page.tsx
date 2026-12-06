import type { Metadata } from 'next';

import { FeatureFlagsAdmin } from '@/components/platform/feature-flags-admin';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Feature flags',
  description: 'Manage global flags, rollouts, and tenant overrides.',
  path: '/platform/flags',
});

export default async function PlatformFlagsPage() {
  const locale = await getLocale();
  return <FeatureFlagsAdmin locale={locale} />;
}
