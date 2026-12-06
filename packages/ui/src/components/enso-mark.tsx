import type { ComponentPropsWithRef } from 'react';

import { cn } from '../lib/cn';

export type EnsoMarkProps = ComponentPropsWithRef<'svg'> & {
  /** Draw the stroke once on mount. Ignored when the user prefers reduced motion. */
  draw?: boolean;
};

/**
 * An incomplete brush circle (enso) used as KUROHA's recurring brand mark.
 * Decorative by default; pass a title via aria-label and role="img" when it
 * carries meaning.
 */
export function EnsoMark({ className, draw = false, ...props }: EnsoMarkProps) {
  return (
    <svg
      viewBox="0 0 100 100"
      fill="none"
      aria-hidden="true"
      focusable="false"
      className={cn('text-accent', className)}
      {...props}
    >
      <path
        d="M31 13.5c9.6-4.6 22.5-4.5 32.6 1.5 15.8 9.4 23.7 29.5 17.4 46.8-5.6 15.5-21.6 26-37.9 24.6-14.9-1.3-28.4-12.2-31.6-27.3-1.6-7.6.1-15.6 4.3-22"
        pathLength={100}
        stroke="currentColor"
        strokeWidth={2.5}
        strokeLinecap="round"
        className={draw ? 'enso-draw' : undefined}
      />
      <path
        d="M35.5 18.5c8.1-3.4 18.4-3 26.3 1.3"
        pathLength={100}
        stroke="currentColor"
        strokeWidth={1.2}
        strokeLinecap="round"
        opacity={0.5}
        className={draw ? 'enso-draw' : undefined}
      />
    </svg>
  );
}
