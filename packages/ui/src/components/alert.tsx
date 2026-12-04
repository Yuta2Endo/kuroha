import { cva, type VariantProps } from 'class-variance-authority';
import type { ComponentPropsWithRef } from 'react';

import { cn } from '../lib/cn';

const alertVariants = cva('rounded-[var(--radius-control)] border p-4 text-sm', {
  variants: {
    variant: {
      info: 'border-border bg-surface-2 text-text',
      success: 'border-success/40 bg-success/10 text-text',
      warning: 'border-warning/40 bg-warning/10 text-text',
      danger: 'border-danger/40 bg-danger/10 text-text',
    },
  },
  defaultVariants: {
    variant: 'info',
  },
});

export type AlertProps = ComponentPropsWithRef<'div'> & VariantProps<typeof alertVariants>;

export function Alert({ className, variant = 'info', role, ...props }: AlertProps) {
  return (
    <div
      role={role ?? (variant === 'danger' ? 'alert' : 'status')}
      className={cn(alertVariants({ variant }), className)}
      {...props}
    />
  );
}
