import type { Metadata } from 'next';

import { PlaceholderPage } from '@/components/placeholder-page';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Recover access',
  description: 'Account recovery is not connected in the KUROHA preview.',
  path: '/forgot-password',
});

export default function ForgotPasswordPage() {
  return (
    <PlaceholderPage
      eyebrow="Account"
      title="Recover access"
      description="Recovery will use single-use tokens, explicit expiry, rate limits, and a reviewed notification channel."
      note="No recovery form is shown because there are no accounts or sessions yet. Recovery arrives with the identity stage."
    />
  );
}
