import type { Metadata } from 'next';

import { FeedbackAdmin } from '@/components/platform/feedback-admin';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Beta feedback',
  description: 'Triage defect, usability, accessibility, performance, and content reports.',
  path: '/platform/feedback',
});

export default function PlatformFeedbackPage() {
  return <FeedbackAdmin />;
}
