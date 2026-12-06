import type { ReactNode } from 'react';

import { cn } from '../lib/cn';
import { EnsoMark } from './enso-mark';

export type EmptyStateProps = {
  title: string;
  description?: string;
  icon?: ReactNode;
  action?: ReactNode;
  className?: string;
};

export function EmptyState({ title, description, icon, action, className }: EmptyStateProps) {
  return (
    <div
      className={cn(
        'flex flex-col items-center justify-center rounded-[var(--radius-card)] border border-dashed border-border bg-surface-1 px-6 py-12 text-center',
        className,
      )}
    >
      <div className="mb-4 text-text-subtle">
        {icon ?? <EnsoMark className="size-10 text-accent/45" />}
      </div>
      <p className="text-base font-semibold text-text">{title}</p>
      {description ? <p className="mt-1 max-w-md text-sm text-text-muted">{description}</p> : null}
      {action ? <div className="mt-5">{action}</div> : null}
    </div>
  );
}
