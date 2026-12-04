import type { Metadata } from 'next';

import { Container, SectionHeading } from '@kuroha/ui';

import { LoginForm } from '@/components/auth/login-form';
import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Sign in',
  description: 'Sign in to your KUROHA account.',
  path: '/login',
});

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ verified?: string }>;
}) {
  const params = await searchParams;
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Account"
        title="Sign in"
        description="Use your verified KUROHA account. Sessions are stored server-side and can be reviewed or revoked from your account page."
      />
      <div className="mt-8">
        <LoginForm verified={params.verified === '1'} />
      </div>
    </Container>
  );
}
