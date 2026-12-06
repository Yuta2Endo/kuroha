'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import type { SupportView } from '@kuroha/contracts';
import { Alert, Badge, Card, CardContent, Skeleton } from '@kuroha/ui';

import type { Locale } from '@/lib/i18n';
import { getSupportView } from '@/lib/platform-api';

import { formatDateTime, statusVariant, tableClassName, thClassName } from './platform-shared';

function tenantStatusLabel(status: string, ru: boolean): string {
  switch (status) {
    case 'active':
      return ru ? 'активен' : 'active';
    case 'suspended':
      return ru ? 'приостановлен' : 'suspended';
    case 'archived':
      return ru ? 'в архиве' : 'archived';
    case 'draft':
      return ru ? 'черновик' : 'draft';
    case 'deletion_pending':
      return ru ? 'удаление запланировано' : 'deletion pending';
    case 'deleted':
      return ru ? 'удалён' : 'deleted';
    default:
      return status;
  }
}

function visibilityLabel(visibility: string, ru: boolean): string {
  switch (visibility) {
    case 'public':
      return ru ? 'публичная' : 'public';
    case 'unlisted':
      return ru ? 'скрытая' : 'unlisted';
    case 'private':
      return ru ? 'приватная' : 'private';
    default:
      return visibility;
  }
}

export function SupportViewPanel({ wikiId, locale = 'en' }: { wikiId: string; locale?: Locale }) {
  const ru = locale === 'ru';
  const [view, setView] = useState<SupportView | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const next = await getSupportView(wikiId);
        if (active) setView(next);
      } catch (caught) {
        if (active) {
          setError(
            caught instanceof Error
              ? caught.message
              : ru
                ? 'Не удалось загрузить просмотр поддержки.'
                : 'The support view could not load.',
          );
        }
      } finally {
        if (active) setLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [wikiId, ru]);

  if (loading && !view) {
    return (
      <Card>
        <CardContent className="p-6" aria-busy="true">
          <Skeleton className="h-40" />
        </CardContent>
      </Card>
    );
  }
  if (error && !view) {
    return (
      <div className="space-y-3">
        <Alert variant="danger">{error}</Alert>
        <Link
          href="/platform/support"
          className="text-sm text-accent-text underline underline-offset-4"
        >
          {ru ? 'Назад к доступу поддержки' : 'Back to support access'}
        </Link>
      </div>
    );
  }
  if (!view) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-text-muted">
            <Link
              href="/platform/support"
              className="text-accent-text underline underline-offset-4"
            >
              {ru ? 'Доступ поддержки' : 'Support access'}
            </Link>{' '}
            / {ru ? 'просмотр только для чтения' : 'read-only view'}
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-text">{view.tenant.name}</h2>
          <p className="mt-1 text-sm text-text-muted">
            {view.tenant.slug} · {tenantStatusLabel(view.tenant.status, ru)} ·{' '}
            {visibilityLabel(view.tenant.visibility, ru)}
          </p>
        </div>
        <Badge variant="warning">
          {view.grant.kind === 'break_glass'
            ? ru
              ? 'аварийный доступ'
              : 'break-glass access'
            : ru
              ? 'стандартный доступ'
              : 'standard access'}
        </Badge>
      </div>

      <Alert variant="warning">
        {ru
          ? `Только чтение. Просмотр доступен до ${formatDateTime(
              view.grant.expiresAt,
            )} по гранту ${view.grant.reasonCode}. Каждый доступ фиксируется в аудите.`
          : `Read-only surface. This view is available until ${formatDateTime(
              view.grant.expiresAt,
            )} under grant ${view.grant.reasonCode}. Every access is audited.`}
      </Alert>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          [ru ? 'Владелец' : 'Owner', view.tenant.ownerEmail],
          [ru ? 'Участники' : 'Members', view.tenant.memberCount],
          [ru ? 'Страницы' : 'Pages', view.tenant.pageCount],
          [ru ? 'Открытые жалобы' : 'Open reports', view.tenant.openReportCount],
        ].map(([label, value]) => (
          <Card key={String(label)}>
            <CardContent className="p-4">
              <p className="text-xs uppercase tracking-wide text-text-muted">{label}</p>
              <p className="mt-1 break-words text-lg font-semibold text-text">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-0">
            <h3 className="p-5 pb-2 font-display text-base font-semibold text-text">
              {ru ? 'Участники' : 'Members'}
            </h3>
            <div className="max-h-80 overflow-auto">
              <table className={tableClassName}>
                <thead>
                  <tr>
                    <th className={thClassName}>{ru ? 'Пользователь' : 'User'}</th>
                    <th className={thClassName}>{ru ? 'Статус' : 'Status'}</th>
                    <th className={thClassName}>{ru ? 'Роли' : 'Roles'}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.members.map((member) => (
                    <tr key={member.userId} className="border-b border-border last:border-0">
                      <td className="px-3 py-2">
                        <p>{member.displayName}</p>
                        <p className="text-xs text-text-muted">{member.email}</p>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={statusVariant(member.status)}>{member.status}</Badge>
                      </td>
                      <td className="px-3 py-2 text-text-muted">
                        {member.roles.join(', ') || '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-0">
            <h3 className="p-5 pb-2 font-display text-base font-semibold text-text">
              {ru ? 'Страницы (только заголовки)' : 'Pages (titles only)'}
            </h3>
            <div className="max-h-80 overflow-auto">
              <table className={tableClassName}>
                <thead>
                  <tr>
                    <th className={thClassName}>{ru ? 'Заголовок' : 'Title'}</th>
                    <th className={thClassName}>{ru ? 'Статус' : 'Status'}</th>
                    <th className={thClassName}>{ru ? 'Обновлено' : 'Updated'}</th>
                  </tr>
                </thead>
                <tbody>
                  {view.pages.map((page) => (
                    <tr key={page.id} className="border-b border-border last:border-0">
                      <td className="px-3 py-2">
                        <p>{page.title}</p>
                        <p className="text-xs text-text-muted">{page.slug}</p>
                      </td>
                      <td className="px-3 py-2">
                        <Badge variant={statusVariant(page.status)}>{page.status}</Badge>
                      </td>
                      <td className="px-3 py-2 text-text-muted">
                        {formatDateTime(page.updatedAt)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {view.pages.length === 0 ? (
              <p className="p-5 text-sm text-text-muted">{ru ? 'Нет страниц.' : 'No pages.'}</p>
            ) : null}
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <h3 className="font-display text-base font-semibold text-text">
              {ru ? 'Настройки сообщества' : 'Community settings'}
            </h3>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between gap-2">
                <dt>{ru ? 'Обсуждения' : 'Discussions'}</dt>
                <dd>
                  {view.communitySettings.discussionsEnabled
                    ? ru
                      ? 'Включены'
                      : 'Enabled'
                    : ru
                      ? 'Отключены'
                      : 'Disabled'}
                </dd>
              </div>
              <div className="flex justify-between gap-2">
                <dt>{ru ? 'Жалобы' : 'Reports'}</dt>
                <dd>
                  {view.communitySettings.reportsEnabled
                    ? ru
                      ? 'Включены'
                      : 'Enabled'
                    : ru
                      ? 'Отключены'
                      : 'Disabled'}
                </dd>
              </div>
            </dl>
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h3 className="font-display text-base font-semibold text-text">
              {ru ? 'Домены' : 'Domains'}
            </h3>
            {view.domains.length === 0 ? (
              <p className="mt-2 text-sm text-text-muted">
                {ru ? 'Нет пользовательских доменов.' : 'No custom domains.'}
              </p>
            ) : (
              <ul className="mt-2 space-y-1 text-sm">
                {view.domains.map((domain) => (
                  <li key={domain.id} className="font-mono text-xs">
                    {domain.hostname} · {domain.verificationStatus} · TLS {domain.tlsStatus}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-0">
          <h3 className="p-5 pb-2 font-display text-base font-semibold text-text">
            {ru ? 'Последние события аудита' : 'Recent audit events'}
          </h3>
          <div className="overflow-x-auto">
            <table className={tableClassName}>
              <thead>
                <tr>
                  <th className={thClassName}>{ru ? 'Время' : 'Time'}</th>
                  <th className={thClassName}>{ru ? 'Действие' : 'Action'}</th>
                  <th className={thClassName}>{ru ? 'Актор' : 'Actor'}</th>
                  <th className={thClassName}>{ru ? 'Причина' : 'Reason'}</th>
                </tr>
              </thead>
              <tbody>
                {view.recentAudit.map((event) => (
                  <tr key={event.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2 text-text-muted">{formatDateTime(event.createdAt)}</td>
                    <td className="px-3 py-2 font-mono text-xs">{event.action}</td>
                    <td className="px-3 py-2">{event.actorEmail ?? (ru ? 'система' : 'system')}</td>
                    <td className="px-3 py-2 text-text-muted">{event.reason ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
