import { KeyRound, LockKeyhole } from 'lucide-react';
import type { Metadata } from 'next';
import Link from 'next/link';

import {
  Alert,
  buttonVariants,
  Card,
  CardDescription,
  CardHeader,
  CardTitle,
  Container,
  EmptyState,
  SectionHeading,
} from '@kuroha/ui';

import { createPageMetadata } from '@/lib/metadata';

export const metadata: Metadata = createPageMetadata({
  title: 'Sign in',
  description:
    'Authentication is not connected in the KUROHA preview. Accounts and sessions arrive in a later approved stage.',
  path: '/login',
});

export default function LoginPage() {
  return (
    <Container className="py-16 sm:py-20">
      <SectionHeading
        as="h1"
        eyebrow="Account"
        title="Sign in"
        description="Authentication will be introduced with verified sessions, safe cookie scope, recovery, and tenant-aware authorization."
      />

      <div className="mt-8 max-w-3xl space-y-6">
        <Alert variant="warning">
          No login form is shown because there is no identity provider, session store, or protected
          surface yet. A form that cannot authenticate would be misleading.
        </Alert>

        <EmptyState
          icon={<LockKeyhole className="size-8" aria-hidden="true" />}
          title="Accounts are not connected"
          description="The next identity stage adds registration, sign-in, session management, recovery, and security tests."
          action={
            <Link href="/about" className={buttonVariants({ variant: 'secondary' })}>
              Read about the roadmap
            </Link>
          }
        />

        <div className="grid gap-5 sm:grid-cols-2">
          <Card>
            <CardHeader>
              <KeyRound className="size-5 text-accent-text" aria-hidden="true" />
              <CardTitle className="text-base">Planned security baseline</CardTitle>
              <CardDescription>
                Verified email, password hashing with a reviewed algorithm, session rotation,
                recovery tokens, and rate limits.
              </CardDescription>
            </CardHeader>
          </Card>
          <Card>
            <CardHeader>
              <LockKeyhole className="size-5 text-accent-text" aria-hidden="true" />
              <CardTitle className="text-base">Tenant-aware sessions</CardTitle>
              <CardDescription>
                Session cookies must be scoped deliberately across platform and wiki hosts. A
                client-supplied tenant ID is never proof of context.
              </CardDescription>
            </CardHeader>
          </Card>
        </div>

        <p className="text-sm text-text-muted">
          Need an account later?{' '}
          <Link
            href="/register"
            className="rounded-sm font-medium text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Registration preview
          </Link>{' '}
          ·{' '}
          <Link
            href="/forgot-password"
            className="rounded-sm font-medium text-accent-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            Recovery preview
          </Link>
        </p>
      </div>
    </Container>
  );
}
