import type { Metadata } from 'next';

import { SupportViewPanel } from '@/components/platform/support-view';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Support view',
  description: 'Read-only tenant view available through a time-boxed support grant.',
  path: '/platform/support',
});

export default async function PlatformSupportViewPage({
  params,
}: {
  params: Promise<{ wikiId: string }>;
}) {
  const { wikiId } = await params;
  return <SupportViewPanel wikiId={wikiId} />;
}
