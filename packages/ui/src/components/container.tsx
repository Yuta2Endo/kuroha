import type { ComponentPropsWithRef } from 'react';

import { cn } from '../lib/cn';

const widths = {
  default: 'max-w-6xl',
  narrow: 'max-w-3xl',
  wide: 'max-w-7xl',
} as const;

export type ContainerProps = ComponentPropsWithRef<'div'> & {
  size?: keyof typeof widths;
};

export function Container({ className, size = 'default', ...props }: ContainerProps) {
  return (
    <div
      className={cn('mx-auto w-full px-4 sm:px-6 lg:px-8', widths[size], className)}
      {...props}
    />
  );
}
