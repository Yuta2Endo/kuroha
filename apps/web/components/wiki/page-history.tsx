'use client';

import { ArrowLeftRight, Eye, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useState } from 'react';

import type {
  PageDetail,
  PageDiff,
  PageRevisionDetail,
  PageRevisionSummary,
} from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent } from '@kuroha/ui';

import {
  diffPageRevisions,
  getPage,
  getPageRevision,
  listMyWikis,
  listPageRevisions,
  restorePageRevision,
} from '@/lib/wiki-api';

type PageHistoryProps = { slug: string; pageId: string; locale?: 'en' | 'ru' };

function formatDate(value: string, loc: 'en' | 'ru'): string {
  return new Intl.DateTimeFormat(loc, { dateStyle: 'medium', timeStyle: 'short' }).format(
    new Date(value),
  );
}

export function PageHistory({ slug, pageId, locale = 'en' }: PageHistoryProps) {
  const ru = locale === 'ru';
  const router = useRouter();
  const [page, setPage] = useState<PageDetail | null>(null);
  const [revisions, setRevisions] = useState<PageRevisionSummary[]>([]);
  const [selected, setSelected] = useState<PageRevisionDetail | null>(null);
  const [diff, setDiff] = useState<PageDiff | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const wikis = await listMyWikis();
        const wiki = wikis.find((candidate) => candidate.slug === slug);
        if (!wiki) {
          throw new Error('You do not have access to this Wiki.');
        }
        const [loadedPage, loadedRevisions] = await Promise.all([
          getPage(wiki.id, pageId),
          listPageRevisions(wiki.id, pageId),
        ]);
        if (!cancelled) {
          setPage(loadedPage);
          setRevisions(loadedRevisions);
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(loadError instanceof Error ? loadError.message : 'History could not load.');
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }
    void load();
    return () => {
      cancelled = true;
    };
  }, [slug, pageId]);

  async function withWiki(action: (wikiId: string) => Promise<void>, key: string) {
    setBusy(key);
    setError(null);
    try {
      const wikis = await listMyWikis();
      const wiki = wikis.find((candidate) => candidate.slug === slug);
      if (!wiki) {
        throw new Error('You do not have access to this Wiki.');
      }
      await action(wiki.id);
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'The action failed.');
    } finally {
      setBusy(null);
    }
  }

  function viewRevision(revision: PageRevisionSummary) {
    void withWiki(async (wikiId) => {
      const detail = await getPageRevision(wikiId, pageId, revision.id);
      setSelected(detail);
      setDiff(null);
    }, `view-${revision.id}`);
  }

  function compareRevision(revision: PageRevisionSummary) {
    void withWiki(async (wikiId) => {
      const result = await diffPageRevisions(wikiId, pageId, revision.id);
      setDiff(result);
      setSelected(null);
    }, `diff-${revision.id}`);
  }

  function restoreRevision(revision: PageRevisionSummary) {
    if (!window.confirm(`Restore revision ${revision.revisionNumber} as a new revision?`)) {
      return;
    }
    void withWiki(async (wikiId) => {
      await restorePageRevision(wikiId, pageId, revision.id);
      router.push(`/w/${slug}/pages/${pageId}/edit`);
    }, `restore-${revision.id}`);
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="p-6" aria-busy="true" aria-live="polite">
          <p className="text-sm text-text-muted">Loading revision history…</p>
        </CardContent>
      </Card>
    );
  }

  if (error && !page) {
    return <Alert variant="danger">{error}</Alert>;
  }

  return (
    <div className="space-y-6">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {page ? (
        <div className="flex flex-wrap items-center gap-3">
          <Badge variant="neutral">{page.title}</Badge>
          <Badge variant="accent">{ru ? `Текущая ревизия ${page.revisionNumber}` : `Current revision ${page.revisionNumber}`}</Badge>
          {page.publishedRevision ? (
            <Badge variant="success">
              {ru ? `Опубликованная ревизия ${page.publishedRevision.revisionNumber}` : `Published revision ${page.publishedRevision.revisionNumber}`}
            </Badge>
          ) : (
            <Badge variant="warning">{ru ? 'Не опубликовано' : 'Not published'}</Badge>
          )}
        </div>
      ) : null}

      <Card>
        <CardContent className="p-0">
          <ol className="divide-y divide-border">
            {revisions.map((revision) => {
              const isCurrent = revision.id === page?.currentRevisionId;
              return (
                <li key={revision.id} className="p-5">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="font-display text-base font-semibold text-text">
                          {ru ? `Ревизия ${revision.revisionNumber}` : `Revision ${revision.revisionNumber}`}
                        </h2>
                        {isCurrent ? <Badge variant="accent">{ru ? 'Рабочая ревизия' : 'Working revision'}</Badge> : null}
                      </div>
                      <p className="mt-1 text-sm text-text-muted">
                        {revision.summary || (ru ? 'Без описания правки.' : 'No edit summary.')}
                      </p>
                      <p className="mt-1 text-xs text-text-subtle">
                        {revision.authorName} · {formatDate(revision.createdAt, locale)}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => viewRevision(revision)}
                        isLoading={busy === `view-${revision.id}`}
                      >
                        <Eye className="size-4" aria-hidden="true" />
                        {ru ? 'Просмотр' : 'View'}
                      </Button>
                      {!isCurrent ? (
                        <>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => compareRevision(revision)}
                            isLoading={busy === `diff-${revision.id}`}
                          >
                            <ArrowLeftRight className="size-4" aria-hidden="true" />
                            {ru ? 'Сравнить с текущей' : 'Compare to current'}
                          </Button>
                          <Button
                            variant="secondary"
                            size="sm"
                            onClick={() => restoreRevision(revision)}
                            isLoading={busy === `restore-${revision.id}`}
                          >
                            <RotateCcw className="size-4" aria-hidden="true" />
                            {ru ? 'Восстановить' : 'Restore'}
                          </Button>
                        </>
                      ) : null}
                    </div>
                  </div>
                </li>
              );
            })}
          </ol>
        </CardContent>
      </Card>

      {selected ? (
        <Card>
          <CardContent className="p-5">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-text">
                {ru ? `Исходник ревизии ${selected.revisionNumber}` : `Revision ${selected.revisionNumber} source`}
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setSelected(null)}>
                {ru ? 'Закрыть' : 'Close'}
              </Button>
            </div>
            <pre className="mt-4 max-h-96 overflow-auto rounded-[var(--radius-card)] border border-border bg-surface-2 p-4 text-sm leading-relaxed text-text">
              <code>{selected.contentSource}</code>
            </pre>
          </CardContent>
        </Card>
      ) : null}

      {diff ? (
        <Card>
          <CardContent className="p-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-text">
                Revision {diff.fromRevision} compared with {diff.toRevision}
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setDiff(null)}>
                {ru ? 'Закрыть' : 'Close'}
              </Button>
            </div>
            <ol className="mt-4 max-h-96 overflow-auto rounded-[var(--radius-card)] border border-border font-mono text-sm">
              {diff.lines.map((line, index) => (
                <li
                  key={`${index}-${line.type}`}
                  className={
                    line.type === 'added'
                      ? 'bg-success/10 px-4 py-1 text-success'
                      : line.type === 'removed'
                        ? 'bg-danger/10 px-4 py-1 text-danger'
                        : 'px-4 py-1 text-text-muted'
                  }
                >
                  <span className="sr-only">{line.type}: </span>
                  {line.text || ' '}
                </li>
              ))}
            </ol>
          </CardContent>
        </Card>
      ) : null}

      <p className="text-sm">
        <Link
          href={`/w/${slug}/pages/${pageId}/edit`}
          className="text-accent-text underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
        >
          Return to the editor
        </Link>
      </p>
    </div>
  );
}
