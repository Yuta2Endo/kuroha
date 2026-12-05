'use client';

import Link from 'next/link';
import { ShieldCheck } from 'lucide-react';
import { useEffect, useState } from 'react';

import type { PlatformOverview as Overview, PlatformPermission } from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent, Skeleton } from '@kuroha/ui';

import type { Locale } from '@/lib/i18n';
import { getPlatformOverview, getPlatformSession } from '@/lib/platform-api';

import { formatDateTime, statusVariant } from './platform-shared';

export function PlatformOverview({ locale = 'en' }: { locale?: Locale }) {
  const ru = locale === 'ru';
  const [overview, setOverview] = useState<Overview | null>(null);
  const [permissions, setPermissions] = useState<PlatformPermission[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  async function load() {
    setLoading(true);
    setError(null);
    try {
      const [data, session] = await Promise.all([getPlatformOverview(), getPlatformSession()]);
      setOverview(data);
      setPermissions(session.access?.permissions ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : ru ? 'Не удалось загрузить обзор.' : 'The overview could not load.');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load();
  }, []);

  if (loading && !overview) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6" aria-busy="true" aria-live="polite">
          <p className="text-sm text-text-muted">{ru ? 'Загружаем состояние платформы.' : 'Loading platform status.'}</p>
          <Skeleton className="h-24" />
        </CardContent>
      </Card>
    );
  }

  if (error && !overview) {
    return <Alert variant="danger">{error}</Alert>;
  }

  if (!overview) {
    return null;
  }

  return (
    <div className="space-y-6">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-text-muted">{ru ? 'Тенанты' : 'Tenants'}</p>
            <p className="mt-2 font-display text-3xl font-semibold text-text">
              {overview.tenants.total}
            </p>
            <p className="mt-2 text-sm text-text-muted">
              {[overview.tenants.active, ru ? 'активных' : 'active'].join(' ')} · {[overview.tenants.suspended, ru ? 'приостановлено' : 'suspended'].join(' ')} ·{' '}
              {[overview.tenants.archived, ru ? 'в архиве' : 'archived'].join(' ')}
            </p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-text-muted">{ru ? 'Сотрудники платформы' : 'Platform staff'}</p>
            <p className="mt-2 font-display text-3xl font-semibold text-text">
              {overview.staffCount}
            </p>
            <p className="mt-2 text-sm text-text-muted">{ru ? 'Активные аккаунты сотрудников' : 'Active staff accounts'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-text-muted">{ru ? 'Доступ поддержки' : 'Support access'}</p>
            <p className="mt-2 font-display text-3xl font-semibold text-text">
              {overview.activeSupportGrants}
            </p>
            <p className="mt-2 text-sm text-text-muted">{ru ? 'Активные ограниченные по времени гранты' : 'Active time-boxed grants'}</p>
          </CardContent>
        </Card>
        <Card>
          <CardContent className="p-5">
            <p className="text-sm text-text-muted">{ru ? 'Цепочка аудита' : 'Audit chain'}</p>
            <div className="mt-2 flex items-center gap-2">
              <Badge variant={overview.auditVerification.valid ? 'success' : 'danger'}>
                {overview.auditVerification.valid ? (ru ? 'Валидна' : 'Valid') : (ru ? 'Невалидна' : 'Invalid')}
              </Badge>
              <span className="text-sm text-text-muted">
                {overview.auditVerification.events} {ru ? 'событий' : 'events'}
              </span>
            </div>
            <p className="mt-2 break-all font-mono text-xs text-text-muted">
              {overview.auditVerification.lastHash.slice(0, 24)}…
            </p>
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardContent className="space-y-3 p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="size-5 text-accent-text" aria-hidden="true" />
              <div>
                <h2 className="font-display text-lg font-semibold text-text">{ru ? 'Целостность аудита' : 'Audit integrity'}</h2>
                <p className="text-sm text-text-muted">
                  {ru ? 'Последняя проверка' : 'Last checked'} {formatDateTime(overview.auditVerification.verifiedAt)}
                </p>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Badge
                variant={statusVariant(overview.auditVerification.valid ? 'valid' : 'critical')}
              >
                {overview.auditVerification.valid ? (ru ? 'Цепочка валидна' : 'Chain valid') : (ru ? 'Цепочка нарушена' : 'Chain broken')}
              </Badge>
              <Button variant="secondary" size="sm" onClick={() => void load()} isLoading={loading}>
                {ru ? 'Обновить' : 'Refresh'}
              </Button>
            </div>
          </div>
          {!overview.auditVerification.valid ? (
            <Alert variant="danger">
              {ru ? 'Цепочка аудита нарушена на последовательности' : 'The audit chain is broken at sequence'}{' '}
              {overview.auditVerification.brokenAtSequence ?? (ru ? 'неизвестно' : 'unknown')}. {ru ? 'Остановите привилегированные изменения и разберитесь до продолжения.' : 'Stop privileged changes and investigate before continuing.'}
            </Alert>
          ) : null}
          <p className="text-sm text-text-muted">
            {ru ? 'Последний обзор доступа:' : 'Last access review:'}{' '}
            {overview.lastReviewAt ? formatDateTime(overview.lastReviewAt) : (ru ? 'пока не зафиксирован' : 'not recorded yet')}
          </p>
          <p className="flex flex-wrap gap-4 text-sm">
            {permissions.includes('platform:tenants_read') ? (
              <Link
                href="/platform/tenants"
                className="text-accent-text underline underline-offset-4"
              >
                {ru ? 'Тенанты' : 'Tenants'}
              </Link>
            ) : null}
            {permissions.includes('platform:audit_read') ? (
              <Link
                href="/platform/audit"
                className="text-accent-text underline underline-offset-4"
              >
                {ru ? 'Проводник аудита' : 'Audit explorer'}
              </Link>
            ) : null}
            {permissions.includes('platform:access_review') ? (
              <Link
                href="/platform/access-review"
                className="text-accent-text underline underline-offset-4"
              >
                {ru ? 'Обзор доступа' : 'Access review'}
              </Link>
            ) : null}
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
