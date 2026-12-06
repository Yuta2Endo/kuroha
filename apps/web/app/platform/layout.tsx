import type { Metadata } from 'next';
import Link from 'next/link';
import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';

import type { PlatformPermission, PlatformSession } from '@kuroha/contracts';
import { Badge, Container, SectionHeading } from '@kuroha/ui';

import { getLocale } from '@/lib/locale';
import { createPageMetadata } from '@/lib/metadata';
import { API_BASE_URL } from '@/lib/wiki-api';

export const metadata: Metadata = createPageMetadata({
  title: 'Platform administration',
  description: 'Tenant operations, audit explorer, access review, and feature flags.',
  path: '/platform',
});

export const dynamic = 'force-dynamic';

type NavItem = {
  href: string;
  label: string;
  ruLabel: string;
  permission?: PlatformPermission;
};

const NAV: NavItem[] = [
  { href: '/platform', label: 'Overview', ruLabel: 'Обзор' },
  {
    href: '/platform/tenants',
    label: 'Tenants',
    ruLabel: 'Тенанты',
    permission: 'platform:tenants_read',
  },
  {
    href: '/platform/audit',
    label: 'Audit',
    ruLabel: 'Аудит',
    permission: 'platform:audit_read',
  },
  {
    href: '/platform/access-review',
    label: 'Access review',
    ruLabel: 'Проверка доступа',
    permission: 'platform:access_review',
  },
  {
    href: '/platform/feedback',
    label: 'Feedback',
    ruLabel: 'Обратная связь',
    permission: 'platform:feedback_manage',
  },
  {
    href: '/platform/flags',
    label: 'Feature flags',
    ruLabel: 'Флаги функций',
    permission: 'platform:flags_manage',
  },
  {
    href: '/platform/support',
    label: 'Support access',
    ruLabel: 'Доступ поддержки',
    permission: 'platform:support_access',
  },
];

async function loadSession(): Promise<PlatformSession | 'unauthenticated'> {
  const cookieStore = await cookies();
  const cookie = cookieStore
    .getAll()
    .map((entry) => `${entry.name}=${entry.value}`)
    .join('; ');
  const response = await fetch(`${API_BASE_URL}/platform/session`, {
    headers: { cookie },
    cache: 'no-store',
  });
  if (response.status === 401) {
    return 'unauthenticated';
  }
  if (!response.ok) {
    return { access: null };
  }
  return (await response.json()) as PlatformSession;
}

export default async function PlatformLayout({ children }: { children: React.ReactNode }) {
  const locale = await getLocale();
  const ru = locale === 'ru';
  const session = await loadSession();
  if (session === 'unauthenticated') {
    redirect('/login?next=/platform');
  }

  if (!session.access) {
    return (
      <Container className="py-16 sm:py-20">
        <SectionHeading
          as="h1"
          eyebrow={ru ? 'Платформа' : 'Platform'}
          title={ru ? 'Требуется доступ к платформе' : 'Platform access required'}
          description={
            ru
              ? 'Этот раздел доступен только администраторам платформы, сотрудникам поддержки и аудиторам.'
              : 'This area is limited to platform administrators, support staff, and auditors.'
          }
        />
        <p className="mt-6 text-sm text-text-muted">
          <Link
            href="/account"
            className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
          >
            {ru ? 'Вернуться в аккаунт' : 'Return to your account'}
          </Link>
        </p>
      </Container>
    );
  }

  const access = session.access;
  const nav = NAV.filter(
    (item) => !item.permission || access.permissions.includes(item.permission),
  );

  return (
    <Container className="py-10 sm:py-14">
      <header className="border-b border-border pb-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.14em] text-text-muted">
              {ru ? 'Платформа KUROHA' : 'KUROHA platform'}
            </p>
            <h1 className="mt-1 font-display text-2xl font-semibold tracking-tight text-text">
              {ru ? 'Администрирование' : 'Administration'}
            </h1>
          </div>
          <Badge variant="accent">{access.role.replaceAll('_', ' ')}</Badge>
        </div>
        <nav aria-label={ru ? 'Навигация платформы' : 'Platform navigation'} className="mt-5">
          <ul className="flex flex-wrap gap-2">
            {nav.map((item) => (
              <li key={item.href}>
                <Link
                  href={item.href}
                  className="inline-flex rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 py-2 text-sm font-medium text-text transition-colors hover:bg-surface-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                >
                  {ru ? item.ruLabel : item.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <div className="mt-8">{children}</div>
    </Container>
  );
}
