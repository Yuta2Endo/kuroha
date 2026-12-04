import Link from 'next/link';

import { buttonVariants, Container, EmptyState } from '@kuroha/ui';

export default function NotFound() {
  return (
    <Container className="py-24">
      <EmptyState
        title="Page not found"
        description="The address may have changed, or the page may not exist in this preview."
        action={
          <Link href="/" className={buttonVariants()}>
            Back to the portal
          </Link>
        }
      />
    </Container>
  );
}
