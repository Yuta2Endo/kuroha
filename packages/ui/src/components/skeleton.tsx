import type { ComponentPropsWithRef } from 'react';

import { cn } from '../lib/cn';

export function Skeleton({ className, ...props }: ComponentPropsWithRef<'div'>) {
  return <div aria-hidden="true" className={cn('skeleton rounded-md', className)} {...props} />;
}
