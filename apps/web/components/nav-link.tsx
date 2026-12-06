'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';

import { cn } from '@kuroha/ui';

export type NavLinkProps = {
  href: string;
  label: string;
  className?: string;
  onClick?: () => void;
};

export function NavLink({ href, label, className, onClick }: NavLinkProps) {
  const pathname = usePathname();
  const active = pathname === href || pathname.startsWith(`${href}/`);

  return (
    <Link
      href={href}
      onClick={onClick}
      transitionTypes={['nav-forward']}
      aria-current={active ? 'page' : undefined}
      className={cn(
        'rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus',
        active ? 'bg-surface-2 text-text' : 'text-text-muted hover:bg-surface-2 hover:text-text',
        className,
      )}
    >
      {label}
    </Link>
  );
}
