import { Container, Skeleton } from '@kuroha/ui';

export default function Loading() {
  return (
    <Container className="space-y-8 py-16">
      <Skeleton className="h-10 w-2/3 max-w-xl" />
      <Skeleton className="h-5 w-1/2 max-w-lg" />
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, index) => (
          <Skeleton key={index} className="h-48" />
        ))}
      </div>
    </Container>
  );
}
