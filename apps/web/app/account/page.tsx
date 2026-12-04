import type { Metadata } from 'next';

import { Container, SectionHeading } from '@kuroha/ui';

import { AccountPanel } from '@/components/auth/account-panel';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Your account',
  description: 'Manage your KUROHA profile, preferences, and active sessions.',
  path: '/account',
});

export default function AccountPage() {
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Account"
        title="Your account"
        description="Update your profile and preferences, review active sessions, or sign out."
      />
      <div className="mt-8">
        <AccountPanel />
      </div>
    </Container>
  );
}
