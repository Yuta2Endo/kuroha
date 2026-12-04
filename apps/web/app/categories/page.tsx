import type { Metadata } from 'next';

import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = {
  title: 'Categories',
};

export default function CategoriesPage() {
  return (
    <PlaceholderPage
      eyebrow="Categories"
      title="Browse by subject"
      description="Categories will help readers move across independent wikis without flattening their local editorial choices."
      note="Category pages depend on the content model and public visibility rules. The sample pills on the portal are illustrative only."
    />
  );
}
