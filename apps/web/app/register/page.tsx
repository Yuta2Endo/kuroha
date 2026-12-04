import type { Metadata } from 'next';

import { PlaceholderPage } from '@/components/placeholder-page';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Create account',
  description: 'Account registration is not connected in the KUROHA preview.',
  path: '/register',
});

export default function RegisterPage() {
  return (
    <PlaceholderPage
      eyebrow="Account"
      title="Create an account"
      description="Registration will be introduced with verified email, safe password handling, session controls, and recovery."
      note="No registration form is shown because there is no identity provider or session store yet. A form that cannot create a verified account would be misleading."
    />
  );
}
