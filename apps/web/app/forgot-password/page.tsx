import type { Metadata } from 'next';

import { Container, SectionHeading } from '@kuroha/ui';

import { ForgotPasswordForm } from '@/components/auth/forgot-password-form';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Forgot password',
  description: 'Request a password recovery link for your KUROHA account.',
  path: '/forgot-password',
});

export default function ForgotPasswordPage() {
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Account"
        title="Forgot password"
        description="Recovery responses are generic so the form does not reveal whether an email address is registered."
      />
      <div className="mt-8">
        <ForgotPasswordForm />
      </div>
    </Container>
  );
}
