import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentPropsWithRef } from 'react';

import { cn } from '../lib/cn';

const cardVariants = cva('rounded-[var(--radius-card)] border border-border bg-surface-1', {
  variants: {
    variant: {
      default: '',
      interactive:
        'transition-[border-color,background-color] duration-150 ease-[var(--ease-out)] hover:border-border-strong focus-within:border-border-strong',
      stat: 'bg-surface-2',
      media: 'overflow-hidden p-0',
    },
  },
  defaultVariants: {
    variant: 'default',
  },
});

export type CardProps = ComponentPropsWithRef<'div'> & VariantProps<typeof cardVariants>;

export function Card({ className, variant, ...props }: CardProps) {
  return <div className={cn(cardVariants({ variant }), className)} {...props} />;
}

export function CardHeader({ className, ...props }: ComponentPropsWithRef<'div'>) {
  return <div className={cn('space-y-2 p-6 pb-0', className)} {...props} />;
}

export function CardTitle({ className, children, ...props }: ComponentPropsWithRef<'h3'>) {
  return (
    <h3 className={cn('text-lg font-semibold text-text', className)} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({ className, ...props }: ComponentPropsWithRef<'p'>) {
  return <p className={cn('text-sm leading-relaxed text-text-muted', className)} {...props} />;
}

export function CardContent({ className, ...props }: ComponentPropsWithRef<'div'>) {
  return <div className={cn('p-6', className)} {...props} />;
}

export function CardFooter({ className, ...props }: ComponentPropsWithRef<'div'>) {
  return <div className={cn('flex items-center gap-3 p-6 pt-0', className)} {...props} />;
}

export { cardVariants };
