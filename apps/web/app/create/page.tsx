import type { Metadata } from 'next';

import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = {
  title: 'Create a Wiki',
};

export default function CreateWikiPage() {
  return (
    <PlaceholderPage
      eyebrow="Create"
      title="Start with a clear purpose"
      description="Wiki creation will include naming, reserved-slug checks, domain setup, ownership, and an initial governance model."
      note="Creation is a write operation and requires authentication, tenancy, and audit controls. Those arrive in later approved stages."
    />
  );
}
