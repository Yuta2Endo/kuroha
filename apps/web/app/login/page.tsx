import type { Metadata } from 'next';

import { PlaceholderPage } from '@/components/placeholder-page';

export const metadata: Metadata = {
  title: 'Sign in',
};

export default function LoginPage() {
  return (
    <PlaceholderPage
      eyebrow="Account"
      title="Sign in"
      description="Authentication will be introduced with verified sessions, safe cookie scope, and tenant-aware authorization."
      note="No login form is shown in Stage 01 because there is no identity provider, session store, or protected surface yet."
    />
  );
}
