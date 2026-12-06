'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';

import type { PlatformTenantDetail } from '@kuroha/contracts';
import { Alert, Badge, Card, CardContent, Skeleton } from '@kuroha/ui';

import type { Locale } from '@/lib/i18n';
import { getPlatformTenant } from '@/lib/platform-api';

import { formatDateTime, statusVariant, tableClassName, thClassName } from './platform-shared';

export function TenantDetail({ wikiId, locale = 'en' }: { wikiId: string; locale?: Locale }) {
  const ru = locale === 'ru';
  const [detail, setDetail] = useState<PlatformTenantDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    async function load() {
      setLoading(true);
      try {
        const next = await getPlatformTenant(wikiId);
        if (active) setDetail(next);
      } catch (caught) {
        if (active) {
          setError(
            caught instanceof Error
              ? caught.message
              : ru
                ? 'Не удалось загрузить тенанта.'
                : 'The tenant could not be loaded.',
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

  if (loading && !detail) {
    return (
      <Card>
        <CardContent className="p-6" aria-busy="true">
          <Skeleton className="h-32" />
        </CardContent>
      </Card>
    );
  }
  if (error && !detail) return <Alert variant="danger">{error}</Alert>;
  if (!detail) return null;

  const tenant = detail.tenant;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-sm text-text-muted">
            <Link
              href="/platform/tenants"
              className="text-accent-text underline underline-offset-4"
            >
              {ru ? 'Тенанты' : 'Tenants'}
            </Link>{' '}
            / {tenant.slug}
          </p>
          <h2 className="mt-1 font-display text-xl font-semibold text-text">{tenant.name}</h2>
          <p className="mt-1 text-sm text-text-muted">
            {ru ? 'Владелец' : 'Owner'} {tenant.ownerName} — {tenant.ownerEmail}
          </p>
        </div>
        <Badge variant={statusVariant(tenant.status)}>{tenant.status}</Badge>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          [ru ? 'Участники' : 'Members', tenant.memberCount],
          [ru ? 'Страницы' : 'Pages', tenant.pageCount],
          [ru ? 'Открытые жалобы' : 'Open reports', tenant.openReportCount],
          [
            ru ? 'Последний аудит' : 'Last audit',
            tenant.lastAuditAt ? formatDateTime(tenant.lastAuditAt) : ru ? 'Нет' : 'None',
          ],
        ].map(([label, value]) => (
          <Card key={String(label)}>
            <CardContent className="p-4">
              <p className="text-xs uppercase tracking-wide text-text-muted">{label}</p>
              <p className="mt-1 text-lg font-semibold text-text">{value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardContent className="p-5">
            <h3 className="font-display text-base font-semibold text-text">
              {ru ? 'Домены' : 'Domains'}
            </h3>
            {detail.domains.length === 0 ? (
              <p className="mt-2 text-sm text-text-muted">
                {ru ? 'Нет пользовательских доменов.' : 'No custom domains.'}
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {detail.domains.map((domain) => (
                  <li key={domain.id} className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs">{domain.hostname}</span>
                    <Badge variant={statusVariant(domain.verificationStatus)}>
                      {domain.verificationStatus}
                    </Badge>
                    <Badge variant={statusVariant(domain.tlsStatus)}>TLS {domain.tlsStatus}</Badge>
                    {domain.isPrimary ? (
                      <Badge variant="accent">{ru ? 'Основной' : 'Primary'}</Badge>
                    ) : null}
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardContent className="p-5">
            <h3 className="font-display text-base font-semibold text-text">
              {ru ? 'Переопределения флагов' : 'Flag overrides'}
            </h3>
            {detail.flagOverrides.length === 0 ? (
              <p className="mt-2 text-sm text-text-muted">
                {ru
                  ? 'Нет переопределений флагов для тенанта.'
                  : 'No tenant-specific flag overrides.'}
              </p>
            ) : (
              <ul className="mt-3 space-y-2 text-sm">
                {detail.flagOverrides.map((override) => (
                  <li key={override.key} className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs">{override.key}</span>
                    <Badge variant={override.enabled ? 'success' : 'neutral'}>
                      {override.enabled
                        ? ru
                          ? 'включён'
                          : 'enabled'
                        : ru
                          ? 'отключён'
                          : 'disabled'}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="p-5">
          <h3 className="font-display text-base font-semibold text-text">
            {ru ? 'Активный доступ поддержки' : 'Active support access'}
          </h3>
          {detail.supportGrants.length === 0 ? (
            <p className="mt-2 text-sm text-text-muted">
              {ru
                ? 'Нет активных предоставлений доступа поддержки.'
                : 'No active support access grants.'}
            </p>
          ) : (
            <ul className="mt-3 space-y-2 text-sm">
              {detail.supportGrants.map((grant) => (
                <li key={grant.id} className="flex flex-wrap items-center gap-2">
                  <span>{grant.grantedToName}</span>
                  <Badge
                    variant={statusVariant(grant.kind === 'break_glass' ? 'warning' : 'active')}
                  >
                    {grant.kind === 'break_glass'
                      ? ru
                        ? 'аварийный доступ'
                        : 'break glass'
                      : ru
                        ? 'поддержка'
                        : grant.kind.replace('_', ' ')}
                  </Badge>
                  <span className="text-text-muted">
                    {ru ? 'истекает' : 'expires'} {formatDateTime(grant.expiresAt)} —{' '}
                    {grant.reasonCode}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardContent className="p-0">
          <div className="p-5 pb-2">
            <h3 className="font-display text-base font-semibold text-text">
              {ru ? 'Последние события аудита' : 'Recent audit events'}
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className={tableClassName}>
              <thead>
                <tr>
                  <th className={thClassName}>{ru ? 'Время' : 'Time'}</th>
                  <th className={thClassName}>{ru ? 'Действие' : 'Action'}</th>
                  <th className={thClassName}>{ru ? 'Актор' : 'Actor'}</th>
                  <th className={thClassName}>{ru ? 'Объект' : 'Target'}</th>
                  <th className={thClassName}>{ru ? 'Причина' : 'Reason'}</th>
                </tr>
              </thead>
              <tbody>
                {detail.recentAudit.map((event) => (
                  <tr key={event.id} className="border-b border-border last:border-0">
                    <td className="px-3 py-2 text-text-muted">{formatDateTime(event.createdAt)}</td>
                    <td className="px-3 py-2 font-mono text-xs">{event.action}</td>
                    <td className="px-3 py-2">{event.actorEmail ?? (ru ? 'система' : 'system')}</td>
                    <td className="px-3 py-2 text-xs text-text-muted">
                      {event.targetType}:{event.targetId ?? '-'}
                    </td>
                    <td className="px-3 py-2 text-text-muted">{event.reason ?? '-'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {detail.recentAudit.length === 0 ? (
            <p className="p-5 text-sm text-text-muted">
              {ru ? 'Нет событий аудита для этого тенанта.' : 'No audit events for this tenant.'}
            </p>
          ) : null}
        </CardContent>
      </Card>
    </div>
  );
}
