import type { ReactNode } from 'react';

import { cn } from '../lib/cn';

export type SectionHeadingProps = {
  as?: 'h1' | 'h2' | 'h3';
  eyebrow?: string;
  title: string;
  description?: string;
  action?: ReactNode;
  className?: string;
  id?: string;
};

export function SectionHeading({
  as: Heading = 'h2',
  eyebrow,
  title,
  description,
  action,
  className,
  id,
}: SectionHeadingProps) {
  return (
    <div className={cn('flex flex-wrap items-end justify-between gap-4', className)}>
      <div className="max-w-2xl space-y-2">
        {eyebrow ? (
          <p className="flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.18em] text-accent-text">
            <span aria-hidden="true" className="h-px w-5 bg-accent/70" />
            {eyebrow}
          </p>
        ) : null}
        <Heading id={id} className="text-2xl font-semibold tracking-tight text-text sm:text-3xl">
          {title}
        </Heading>
        {description ? (
          <p className="max-w-xl text-base leading-relaxed text-text-muted">{description}</p>
        ) : null}
      </div>
      {action ? <div className="shrink-0">{action}</div> : null}
    </div>
  );
}
