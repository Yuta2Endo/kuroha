'use client';

import { Eye, History, ImagePlus, Save, Send, Upload } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useEffect, useMemo, useRef, useState } from 'react';

import type { PageDetail, PageStatus } from '@kuroha/contracts';
import { Alert, Badge, Button, Card, CardContent, Input, Textarea } from '@kuroha/ui';

import { draftMatchesPage, editorDraftKey, type StoredDraft } from '@/lib/editor-draft';
import {
  createPage,
  getPage,
  listMyWikis,
  previewPage,
  publishPage,
  submitPage,
  updatePage,
  uploadMedia,
  WikiApiError,
  type PageInput,
} from '@/lib/wiki-api';

type PageEditorProps = {
  slug: string;
  pageId?: string;
  locale?: 'en' | 'ru';
};

type Preview = { html: string } | null;

const AUTOSAVE_DELAY = 1000;

function splitList(value: string): string[] {
  return value
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean);
}

function pageStatusLabel(status: PageStatus | undefined, ru: boolean): string {
  switch (status) {
    case 'review_pending':
      return ru ? 'На проверке' : 'In review';
    case 'changes_requested':
      return ru ? 'Нужны правки' : 'Changes requested';
    case 'published':
      return ru ? 'Опубликовано' : 'Published';
    case 'archived':
      return ru ? 'В архиве' : 'Archived';
    default:
      return ru ? 'Черновик' : 'Draft';
  }
}

export function PageEditor({ slug, pageId, locale = 'en' }: PageEditorProps) {
  const ru = locale === 'ru';
  const router = useRouter();
  const [wikiId, setWikiId] = useState<string | null>(null);
  const [page, setPage] = useState<PageDetail | null>(null);
  const [title, setTitle] = useState('');
  const [pageSlug, setPageSlug] = useState('');
  const [summary, setSummary] = useState('');
  const [content, setContent] = useState('');
  const [editSummary, setEditSummary] = useState('');
  const [categoryText, setCategoryText] = useState('');
  const [tagText, setTagText] = useState('');
  const [preview, setPreview] = useState<Preview>(null);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [autosavedAt, setAutosavedAt] = useState<number | null>(null);
  const [recovered, setRecovered] = useState<StoredDraft | null>(null);
  const fileInput = useRef<HTMLInputElement>(null);
  const draftKey = editorDraftKey(slug, pageId);

  useEffect(() => {
    let cancelled = false;
    async function load() {
      setLoading(true);
      try {
        const wikis = await listMyWikis();
        const wiki = wikis.find((candidate) => candidate.slug === slug);
        if (!wiki) {
          throw new Error(
            ru ? 'У вас нет доступа к этой вики.' : 'You do not have access to this Wiki.',
          );
        }
        if (cancelled) {
          return;
        }
        setWikiId(wiki.id);
        let loadedPage: PageDetail | null = null;
        if (pageId) {
          const loaded = await getPage(wiki.id, pageId);
          if (cancelled) {
            return;
          }
          loadedPage = loaded;
          setPage(loaded);
          setTitle(loaded.title);
          setPageSlug(loaded.slug);
          setSummary(loaded.summary);
          setContent(loaded.currentRevision.contentSource);
          setCategoryText(loaded.categories.map((category) => category.slug).join(', '));
          setTagText(loaded.tags.map((tag) => tag.name).join(', '));
        }
        if (cancelled) {
          return;
        }
        try {
          const raw = window.localStorage.getItem(draftKey);
          if (raw) {
            const draft = JSON.parse(raw) as StoredDraft;
            const unchanged = draftMatchesPage(
              draft,
              loadedPage
                ? {
                    title: loadedPage.title,
                    slug: loadedPage.slug,
                    summary: loadedPage.summary,
                    contentSource: loadedPage.currentRevision.contentSource,
                  }
                : null,
            );
            if (unchanged) {
              window.localStorage.removeItem(draftKey);
            } else {
              setRecovered(draft);
            }
          }
        } catch {
          // Ignore malformed or unavailable drafts.
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : ru
                ? 'Не удалось загрузить редактор.'
                : 'The editor could not load.',
          );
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
  }, [slug, pageId, ru, draftKey]);

  const dirty = useMemo(() => {
    if (!page) {
      return Boolean(title || pageSlug || summary || content);
    }
    return (
      title !== page.title ||
      pageSlug !== page.slug ||
      summary !== page.summary ||
      content !== page.currentRevision.contentSource
    );
  }, [page, title, pageSlug, summary, content]);

  useEffect(() => {
    if (!dirty) {
      return;
    }
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);

  useEffect(() => {
    if (loading || !dirty) {
      return;
    }
    const timer = window.setTimeout(() => {
      const draft: StoredDraft = {
        title,
        pageSlug,
        summary,
        content,
        editSummary,
        categoryText,
        tagText,
        savedAt: Date.now(),
      };
      try {
        window.localStorage.setItem(draftKey, JSON.stringify(draft));
        setAutosavedAt(draft.savedAt);
      } catch {
        // Autosave is best-effort: storage may be unavailable or full.
      }
    }, AUTOSAVE_DELAY);
    return () => window.clearTimeout(timer);
  }, [
    dirty,
    loading,
    draftKey,
    title,
    pageSlug,
    summary,
    content,
    editSummary,
    categoryText,
    tagText,
  ]);

  function restoreDraft() {
    if (!recovered) {
      return;
    }
    setTitle(recovered.title);
    setPageSlug(recovered.pageSlug);
    setSummary(recovered.summary);
    setContent(recovered.content);
    setEditSummary(recovered.editSummary);
    setCategoryText(recovered.categoryText);
    setTagText(recovered.tagText);
    setRecovered(null);
    setNotice(ru ? 'Восстановлен автосохранённый черновик.' : 'Autosaved draft restored.');
  }

  function discardDraft() {
    try {
      window.localStorage.removeItem(draftKey);
    } catch {
      // Nothing to clean up when storage is unavailable.
    }
    setRecovered(null);
    setAutosavedAt(null);
  }

  function payload(): PageInput {
    return {
      title: title.trim(),
      slug: pageSlug.trim(),
      summary: summary.trim(),
      content,
      editSummary: editSummary.trim() || undefined,
      categorySlugs: splitList(categoryText),
      tags: splitList(tagText),
    };
  }

  async function saveDraft(): Promise<PageDetail | null> {
    if (!wikiId) {
      return null;
    }
    setBusy('save');
    setError(null);
    setNotice(null);
    try {
      const saved = page
        ? await updatePage(wikiId, page.id, payload())
        : await createPage(wikiId, payload());
      setPage(saved);
      setTitle(saved.title);
      setPageSlug(saved.slug);
      setSummary(saved.summary);
      setContent(saved.currentRevision.contentSource);
      setCategoryText(saved.categories.map((category) => category.slug).join(', '));
      setTagText(saved.tags.map((tag) => tag.name).join(', '));
      setEditSummary('');
      try {
        window.localStorage.removeItem(draftKey);
      } catch {
        // Autosave cleanup is best-effort.
      }
      setAutosavedAt(null);
      setRecovered(null);
      setNotice(
        ru
          ? `Сохранена ревизия ${saved.revisionNumber}.`
          : `Saved revision ${saved.revisionNumber}.`,
      );
      if (!pageId) {
        router.replace(`/w/${slug}/pages/${saved.id}/edit`);
      }
      return saved;
    } catch (saveError) {
      setError(
        saveError instanceof Error
          ? saveError.message
          : ru
            ? 'Не удалось сохранить страницу.'
            : 'The page could not be saved.',
      );
      return null;
    } finally {
      setBusy(null);
    }
  }

  async function runAction(
    action: 'submit' | 'publish',
    request: (wiki: string, id: string) => Promise<PageDetail>,
  ) {
    if (!wikiId) {
      return;
    }
    const target = !page || dirty ? await saveDraft() : page;
    if (!target) {
      return;
    }
    setBusy(action);
    setError(null);
    try {
      const updated = await request(wikiId, target.id);
      setPage(updated);
      setNotice(
        action === 'submit'
          ? ru
            ? 'Отправлено на проверку.'
            : 'Submitted for review.'
          : ru
            ? `Опубликована ревизия ${updated.publishedRevision?.revisionNumber ?? updated.revisionNumber}.`
            : `Published revision ${updated.publishedRevision?.revisionNumber ?? updated.revisionNumber}.`,
      );
    } catch (actionError) {
      setError(
        actionError instanceof Error
          ? actionError.message
          : ru
            ? 'Не удалось выполнить действие со страницей.'
            : 'The page action could not complete.',
      );
    } finally {
      setBusy(null);
    }
  }

  async function uploadImage(file: File) {
    if (!wikiId) {
      return;
    }
    setBusy('media');
    setError(null);
    setNotice(null);
    try {
      const asset = await uploadMedia(wikiId, file);
      const alt =
        file.name.replace(/\.[^.]+$/, '') || (ru ? 'Загруженное изображение' : 'Uploaded image');
      setContent((current) => {
        const separator = current.length === 0 || current.endsWith('\n') ? '' : '\n\n';
        return `${current}${separator}![${alt}](${asset.url})\n`;
      });
      setNotice(
        ru
          ? 'Изображение загружено. Сохраните черновик, чтобы оставить вставленный Markdown.'
          : 'Image uploaded. Save the draft to keep the inserted Markdown.',
      );
    } catch (uploadError) {
      setError(
        uploadError instanceof Error
          ? uploadError.message
          : ru
            ? 'Не удалось загрузить изображение.'
            : 'The image could not be uploaded.',
      );
    } finally {
      setBusy(null);
      if (fileInput.current) {
        fileInput.current.value = '';
      }
    }
  }

  async function showPreview() {
    if (!wikiId) {
      return;
    }
    setBusy('preview');
    setError(null);
    try {
      const result = await previewPage(wikiId, content);
      setPreview({ html: result.html });
    } catch (previewError) {
      setError(
        previewError instanceof Error
          ? previewError.message
          : ru
            ? 'Не удалось показать предпросмотр.'
            : 'Preview failed.',
      );
    } finally {
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <Card>
        <CardContent className="space-y-3 p-6" aria-busy="true" aria-live="polite">
          <p className="text-sm text-text-muted">
            {ru ? 'Загрузка редактора…' : 'Loading the editor…'}
          </p>
          <div className="h-11 animate-pulse rounded-[var(--radius-control)] bg-surface-2" />
          <div className="h-48 animate-pulse rounded-[var(--radius-control)] bg-surface-2" />
        </CardContent>
      </Card>
    );
  }

  if (error && !wikiId) {
    return <Alert variant="danger">{error}</Alert>;
  }

  const status = page?.status;
  const canSubmit = status === 'draft' || status === 'changes_requested';
  const canPublish = status === 'draft' || status === 'review_pending';

  return (
    <div className="space-y-6">
      <Card>
        <CardContent className="space-y-4 p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="neutral">{pageStatusLabel(status, ru)}</Badge>
              {page ? (
                <Badge variant="neutral">
                  {ru ? `Ревизия ${page.revisionNumber}` : `Revision ${page.revisionNumber}`}
                </Badge>
              ) : null}
              {dirty ? (
                <Badge variant="warning">
                  {ru ? 'Несохранённые изменения' : 'Unsaved changes'}
                </Badge>
              ) : null}
              {autosavedAt && dirty ? (
                <span className="text-xs text-text-subtle" aria-live="polite">
                  {ru ? 'Автосохранено в' : 'Autosaved at'}{' '}
                  {new Intl.DateTimeFormat(ru ? 'ru-RU' : 'en', {
                    hour: '2-digit',
                    minute: '2-digit',
                  }).format(autosavedAt)}
                </span>
              ) : null}
            </div>
            {page ? (
              <Link
                href={`/w/${slug}/pages/${page.id}/history`}
                className="inline-flex items-center gap-2 text-sm text-text-muted underline-offset-4 hover:text-text hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                <History className="size-4" aria-hidden="true" />
                {ru ? 'История ревизий' : 'Revision history'}
              </Link>
            ) : null}
          </div>

          {recovered ? (
            <Alert>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span>
                  {ru ? 'Найден автосохранённый черновик от' : 'An autosaved draft from'}{' '}
                  {new Intl.DateTimeFormat(ru ? 'ru-RU' : 'en', {
                    dateStyle: 'short',
                    timeStyle: 'short',
                  }).format(recovered.savedAt)}
                  .
                </span>
                <span className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={restoreDraft}>
                    {ru ? 'Восстановить' : 'Restore'}
                  </Button>
                  <Button size="sm" variant="ghost" onClick={discardDraft}>
                    {ru ? 'Удалить' : 'Discard'}
                  </Button>
                </span>
              </div>
            </Alert>
          ) : null}

          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={ru ? 'Заголовок' : 'Title'}
              value={title}
              onChange={(event) => setTitle(event.target.value)}
              maxLength={200}
              required
            />
            <Input
              label={ru ? 'Слаг страницы' : 'Page slug'}
              value={pageSlug}
              onChange={(event) => setPageSlug(event.target.value)}
              hint={
                ru ? 'Строчные буквы, цифры и дефисы.' : 'Lowercase letters, numbers, and hyphens.'
              }
              maxLength={80}
              required
            />
          </div>
          <Textarea
            label={ru ? 'Краткое описание' : 'Short summary'}
            value={summary}
            onChange={(event) => setSummary(event.target.value)}
            maxLength={500}
            className="min-h-20"
            hint={
              ru
                ? 'Показывается на главной странице вики и в метаданных статьи.'
                : 'Shown on the Wiki home and in article metadata.'
            }
          />
          <Input
            label={ru ? 'Описание правки' : 'Edit summary'}
            value={editSummary}
            onChange={(event) => setEditSummary(event.target.value)}
            maxLength={500}
            hint={
              ru
                ? 'Необязательная заметка к следующей ревизии.'
                : 'Optional note stored with the next revision.'
            }
          />
          <div className="grid gap-4 sm:grid-cols-2">
            <Input
              label={ru ? 'Категории' : 'Categories'}
              value={categoryText}
              onChange={(event) => setCategoryText(event.target.value)}
              hint={
                ru
                  ? 'Слаги через запятую, например reference, history.'
                  : 'Comma-separated slugs, for example reference, history.'
              }
            />
            <Input
              label={ru ? 'Теги' : 'Tags'}
              value={tagText}
              onChange={(event) => setTagText(event.target.value)}
              hint={
                ru
                  ? 'Метки через запятую, например sources, research.'
                  : 'Comma-separated labels, for example sources, research.'
              }
            />
          </div>
          <Textarea
            label={ru ? 'Содержание статьи' : 'Article content'}
            value={content}
            onChange={(event) => setContent(event.target.value)}
            hint={
              ru
                ? 'Управляемый Markdown. Сырой HTML экранируется; ссылки и заголовки очищаются.'
                : 'Controlled Markdown. Raw HTML is escaped; links and headings are sanitized.'
            }
            className="min-h-80 font-mono text-sm"
            required
          />
          <div className="flex flex-wrap items-center gap-3">
            <input
              ref={fileInput}
              id="editor-image-upload"
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="sr-only"
              onChange={(event) => {
                const file = event.target.files?.[0];
                if (file) {
                  void uploadImage(file);
                }
              }}
            />
            <Button
              type="button"
              variant="secondary"
              size="sm"
              isLoading={busy === 'media'}
              onClick={() => fileInput.current?.click()}
            >
              <ImagePlus className="size-4" aria-hidden="true" />
              {ru ? 'Загрузить изображение' : 'Upload image'}
            </Button>
            <span className="text-xs text-text-subtle">
              {ru
                ? 'PNG, JPEG или WebP до 5 МБ. Изображения нормализуются и хранятся в вики.'
                : 'PNG, JPEG, or WebP up to 5 MB. Images are normalized and stored on the Wiki.'}
            </span>
          </div>
          {error ? <Alert variant="danger">{error}</Alert> : null}
          {notice ? <Alert variant="success">{notice}</Alert> : null}
          <div className="flex flex-wrap gap-2">
            <Button onClick={() => void saveDraft()} isLoading={busy === 'save'}>
              <Save className="size-4" aria-hidden="true" />
              {ru ? 'Сохранить черновик' : 'Save draft'}
            </Button>
            <Button
              variant="secondary"
              onClick={() => void showPreview()}
              isLoading={busy === 'preview'}
            >
              <Eye className="size-4" aria-hidden="true" />
              {ru ? 'Предпросмотр' : 'Preview'}
            </Button>
            {canSubmit ? (
              <Button
                variant="secondary"
                onClick={() => void runAction('submit', submitPage)}
                isLoading={busy === 'submit'}
              >
                <Send className="size-4" aria-hidden="true" />
                {ru ? 'Отправить на проверку' : 'Submit for review'}
              </Button>
            ) : null}
            {canPublish ? (
              <Button
                variant="primary"
                onClick={() => void runAction('publish', publishPage)}
                isLoading={busy === 'publish'}
              >
                <Upload className="size-4" aria-hidden="true" />
                {ru ? 'Опубликовать' : 'Publish'}
              </Button>
            ) : null}
          </div>
          <p className="text-xs leading-relaxed text-text-subtle">
            {ru
              ? 'Опубликованные ревизии остаются публичными, пока вы готовите новый черновик. Восстановление старой ревизии создаёт новую ревизию и не переписывает историю.'
              : 'Published revisions stay public while you prepare a new draft. Restoring an older revision creates a new revision instead of rewriting history.'}
          </p>
        </CardContent>
      </Card>

      {preview ? (
        <Card>
          <CardContent className="p-5 sm:p-6">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-display text-lg font-semibold text-text">
                {ru ? 'Очищенный предпросмотр' : 'Sanitized preview'}
              </h2>
              <Button variant="ghost" size="sm" onClick={() => setPreview(null)}>
                {ru ? 'Закрыть предпросмотр' : 'Close preview'}
              </Button>
            </div>
            <div
              className="wiki-prose mt-4"
              // Preview HTML comes from the API after the same controlled Markdown sanitizer as publish.
              dangerouslySetInnerHTML={{ __html: preview.html }}
            />
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}

export function isPermissionError(error: unknown): boolean {
  return error instanceof WikiApiError && (error.status === 401 || error.status === 403);
}
