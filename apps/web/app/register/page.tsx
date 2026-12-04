import type { Metadata } from 'next';

import { Container, SectionHeading } from '@kuroha/ui';

import { RegisterForm } from '@/components/auth/register-form';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Create account',
  description: 'Create a KUROHA account with a verified email address.',
  path: '/register',
});

export default function RegisterPage() {
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Account"
        title="Create an account"
        description="Registration requires a verified email address. Passwords are hashed with Argon2id and never stored in plain text."
      />
      <div className="mt-8">
        <RegisterForm />
      </div>
    </Container>
  );
}
