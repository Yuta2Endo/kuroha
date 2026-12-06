import type { Metadata } from 'next';

import { FeedbackAdmin } from '@/components/platform/feedback-admin';
import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Beta feedback',
  description: 'Triage defect, usability, accessibility, performance, and content reports.',
  path: '/platform/feedback',
});

export default async function PlatformFeedbackPage() {
  const locale = await getLocale();
  return <FeedbackAdmin locale={locale} />;
}
