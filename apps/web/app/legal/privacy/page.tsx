import type { Metadata } from 'next';

import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = {
  title: 'Privacy',
};

export default function PrivacyPage() {
  return (
    <PlaceholderPage
      eyebrow="Legal"
      title="Privacy"
      description="A reviewed privacy policy will be published before accounts, analytics, or user content collection are enabled."
      note="This page is a structural placeholder, not a legal document. Legal review is required before launch."
    />
  );
}
