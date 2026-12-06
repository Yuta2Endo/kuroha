import { cn } from '@kuroha/ui';

const patterns = [
  'radial-gradient(circle at 28% 18%, color-mix(in oklab, var(--accent) 22%, transparent), transparent 62%)',
  'repeating-linear-gradient(135deg, color-mix(in oklab, var(--accent) 16%, transparent) 0 1px, transparent 1px 7px)',
  'repeating-radial-gradient(circle at 82% 88%, color-mix(in oklab, var(--accent) 14%, transparent) 0 1px, transparent 1px 10px)',
];

const sizes = {
  sm: 'size-10 rounded-[0.6rem] text-sm',
  md: 'size-12 rounded-[0.75rem] text-base',
  lg: 'size-16 rounded-[var(--radius-card)] text-2xl',
} as const;

function hash(value: string): number {
  let result = 0;
  for (let index = 0; index < value.length; index += 1) {
    result = (result * 31 + value.charCodeAt(index)) >>> 0;
  }
  return result;
}

function initials(name: string): string {
  const words = name
    .split(/[\s-]+/)
    .map((word) => word.replace(/[^\p{L}\p{N}]/gu, ''))
    .filter(Boolean);
  if (words.length === 0) {
    return name.slice(0, 1).toUpperCase();
  }
  return words
    .slice(0, 2)
    .map((word) => word[0])
    .join('')
    .toUpperCase();
}

export function WikiMonogram({
  name,
  slug,
  size = 'md',
  className,
}: {
  name: string;
  slug: string;
  size?: keyof typeof sizes;
  className?: string;
}) {
  const pattern = patterns[hash(slug) % patterns.length];

  return (
    <div
      aria-hidden="true"
      className={cn(
        'relative flex shrink-0 items-center justify-center overflow-hidden border border-border bg-surface-2 font-display font-semibold text-accent-text',
        sizes[size],
        className,
      )}
    >
      <span className="absolute inset-0 opacity-70" style={{ backgroundImage: pattern }} />
      <span className="relative tracking-wide">{initials(name)}</span>
    </div>
  );
}
