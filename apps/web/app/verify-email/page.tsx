import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Alert, Container, SectionHeading } from '@kuroha/ui';

import { VerifyEmailPanel } from '@/components/auth/verify-email-panel';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Verify email',
  description: 'Verify the email address for your KUROHA account.',
  path: '/verify-email',
});

export default function VerifyEmailPage() {
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Account"
        title="Verify email"
        description="Verification links are single-use and expire after 24 hours."
      />
      <div className="mt-8">
        <Suspense fallback={<Alert variant="info">Verifying your email address…</Alert>}>
          <VerifyEmailPanel />
        </Suspense>
      </div>
    </Container>
  );
}
