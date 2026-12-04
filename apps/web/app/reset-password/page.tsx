import type { Metadata } from 'next';
import { Suspense } from 'react';

import { Alert, Container, SectionHeading } from '@kuroha/ui';

import { ResetPasswordForm } from '@/components/auth/reset-password-form';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Reset password',
  description: 'Choose a new password for your KUROHA account.',
  path: '/reset-password',
});

export default function ResetPasswordPage() {
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Account"
        title="Reset password"
        description="Recovery links expire and can be used once. Resetting a password revokes every existing session."
      />
      <div className="mt-8">
        <Suspense fallback={<Alert variant="info">Loading the reset form…</Alert>}>
          <ResetPasswordForm />
        </Suspense>
      </div>
    </Container>
  );
}
