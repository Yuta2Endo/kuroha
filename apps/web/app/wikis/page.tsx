import type { Metadata } from 'next';

import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = {
  title: 'Wikis',
};

export default function WikisPage() {
  return (
    <PlaceholderPage
      eyebrow="Wikis"
      title="Independent knowledge spaces"
      description="Every wiki will have its own community, governance, and editorial identity while sharing KUROHA's foundations."
      note="The wiki directory will be connected after tenancy, domains, and public visibility rules are implemented."
    />
  );
}
