import type { Metadata } from 'next';

import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = {
  title: 'Discover',
};

export default function DiscoverPage() {
  return (
    <PlaceholderPage
      eyebrow="Discover"
      title="Find your next rabbit hole"
      description="A future home for curated collections, public wikis, and reader-friendly discovery paths."
      note="Discovery requires public content, ranking signals, and moderation controls. Those arrive after the foundation and identity stages."
    />
  );
}
