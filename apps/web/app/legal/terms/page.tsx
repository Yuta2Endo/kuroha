import type { Metadata } from 'next';

import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = {
  title: 'Terms',
};

export default function TermsPage() {
  return (
    <PlaceholderPage
      eyebrow="Legal"
      title="Terms of use"
      description="Reviewed terms will define acceptable use, content licensing, moderation, and account responsibilities before launch."
      note="This page is a structural placeholder, not a legal document. Legal review is required before launch."
    />
  );
}
