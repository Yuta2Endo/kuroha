import type { Metadata } from 'next';

import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = {
  title: 'Community',
};

export default function CommunityPage() {
  return (
    <PlaceholderPage
      eyebrow="Community"
      title="Knowledge is a collective effort"
      description="A future space for contributor stories, governance notes, events, and cross-wiki collaboration."
      note="Community features require identity, roles, moderation, and notification boundaries. They are intentionally out of scope for Stage 01."
    />
  );
}
