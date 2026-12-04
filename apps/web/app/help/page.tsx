import type { Metadata } from 'next';

import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = {
  title: 'Help',
};

export default function HelpPage() {
  return (
    <PlaceholderPage
      eyebrow="Help"
      title="Guidance will live here"
      description="Reader help, contributor guides, moderation references, and accessibility notes will be organized in this space."
      note="Support content depends on the features it documents. Stage 01 ships only the shell and its foundations."
    />
  );
}
