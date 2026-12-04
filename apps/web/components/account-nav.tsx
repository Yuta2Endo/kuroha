'use client';

import { LogOut } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import type { PublicUser } from '@kuroha/contracts';

import {
  AUTH_CHANGED_EVENT,
  getMe,
  logout as signOutRequest,
  notifyAuthChanged,
} from '@/lib/auth-api';

export type AccountNavProps = {
  variant?: 'desktop' | 'mobile';
};

const linkClassName =
  'rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium text-text-muted transition-colors hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus';

export function AccountNav({ variant = 'desktop' }: AccountNavProps) {
  const router = useRouter();
  const [user, setUser] = useState<PublicUser | null | undefined>(undefined);
  const [signingOut, setSigningOut] = useState(false);

  useEffect(() => {
    let active = true;

    const load = () => {
      getMe()
        .then((result) => {
          if (active) {
            setUser(result);
          }
        })
        .catch(() => {
          if (active) {
            setUser(null);
          }
        });
    };

    load();
    window.addEventListener(AUTH_CHANGED_EVENT, load);

    return () => {
      active = false;
      window.removeEventListener(AUTH_CHANGED_EVENT, load);
    };
  }, []);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await signOutRequest();
    } finally {
      setUser(null);
      setSigningOut(false);
      notifyAuthChanged();
      router.push('/');
      router.refresh();
    }
  }

  if (user === undefined) {
    return <span className="hidden h-9 w-20 sm:block" aria-hidden="true" />;
  }

  if (!user) {
    return (
      <Link
        href="/login"
        className={variant === 'mobile' ? 'block' : `hidden sm:inline-flex ${linkClassName}`}
      >
        Sign in
      </Link>
    );
  }

  if (variant === 'mobile') {
    return (
      <div className="space-y-1 border-t border-border pt-2">
        <Link
          href="/account"
          className="block rounded-[var(--radius-control)] px-3 py-2.5 text-sm font-medium text-text hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          {user.displayName}
        </Link>
        <button
          type="button"
          onClick={handleSignOut}
          disabled={signingOut}
          className="flex w-full items-center gap-2 rounded-[var(--radius-control)] px-3 py-2.5 text-left text-sm font-medium text-text-muted hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60"
        >
          <LogOut className="size-4" aria-hidden="true" />
          {signingOut ? 'Signing out…' : 'Sign out'}
        </button>
      </div>
    );
  }

  return (
    <div className="hidden items-center gap-1 sm:flex">
      <Link
        href="/account"
        className="max-w-40 truncate rounded-[var(--radius-control)] px-3 py-2 text-sm font-medium text-text-muted transition-colors hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
      >
        {user.displayName}
      </Link>
      <button
        type="button"
        onClick={handleSignOut}
        disabled={signingOut}
        aria-label="Sign out"
        className="inline-flex size-9 items-center justify-center rounded-[var(--radius-control)] text-text-muted transition-colors hover:bg-surface-2 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus disabled:opacity-60"
      >
        <LogOut className="size-4" aria-hidden="true" />
      </button>
    </div>
  );
}
