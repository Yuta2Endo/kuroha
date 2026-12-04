import type { Metadata } from 'next';

import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = {
  title: 'About',
};

export default function AboutPage() {
  return (
    <PlaceholderPage
      eyebrow="About"
      title="A calmer model for shared knowledge"
      description="KUROHA is designed as a network of independent wikis: distinct communities, shared infrastructure, and durable public records."
      note="This preview establishes the visual and interaction foundation only. Product, legal, and governance copy will be reviewed before launch."
    />
  );
}
