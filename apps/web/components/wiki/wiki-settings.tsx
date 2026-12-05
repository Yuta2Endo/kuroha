'use client';

import { Download, Save } from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, type FormEvent } from 'react';

import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  EmptyState,
  Input,
  Skeleton,
} from '@kuroha/ui';

import type { CommunitySettings, WikiTheme } from '@kuroha/contracts';

import type { Locale } from '@/lib/i18n';
import { getCommunitySettings, updateCommunitySettings } from '@/lib/community-api';
import {
  exportWiki,
  getWikiTheme,
  listMyWikis,
  updateWiki,
  updateWikiTheme,
  WikiApiError,
  type WikiSummary,
} from '@/lib/wiki-api';

type SettingsState = {
  name: string;
  description: string;
  visibility: 'public' | 'unlisted' | 'private';
  defaultLocale: string;
};

function toState(wiki: WikiSummary): SettingsState {
  return {
    name: wiki.name,
    description: wiki.description,
    visibility: wiki.visibility,
    defaultLocale: wiki.defaultLocale,
  };
}

export function WikiSettings({ slug, locale }: { slug: string; locale?: Locale }) {
  const ru = locale === 'ru';
  const [wiki, setWiki] = useState<WikiSummary | null>(null);
  const [settings, setSettings] = useState<SettingsState | null>(null);
  const [theme, setTheme] = useState<WikiTheme | null>(null);
  const [community, setCommunity] = useState<CommunitySettings | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let active = true;

    listMyWikis()
      .then(async (wikis) => {
        if (!active) {
          return;
        }
        const found = wikis.find((candidate) => candidate.slug === slug);
        if (!found) {
          setWiki(null);
          return;
        }
        setWiki(found);
        setSettings(toState(found));
        const loaded = await getWikiTheme(found.id);
        if (active) {
          setTheme(loaded.theme);
        }
        try {
          const loadedCommunity = await getCommunitySettings(found.id);
          if (active) {
            setCommunity(loadedCommunity);
          }
        } catch {
          // Editors can manage content and theme but not community settings.
        }
      })
      .catch((caught: unknown) => {
        if (!active) {
          return;
        }
        if (caught instanceof WikiApiError && caught.status === 401) {
          setError(ru ? 'Войдите, чтобы управлять этой вики.' : 'Sign in to manage this Wiki.');
          return;
        }
        setError(ru ? 'Не удалось загрузить настройки вики.' : 'The Wiki settings could not be loaded.');
      })
      .finally(() => {
        if (active) {
          setLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [slug]);

  async function handleSettings(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!wiki || !settings) {
      return;
    }
    setError(null);
    setNotice(null);
    setSaving(true);

    try {
      const updated = await updateWiki(wiki.id, settings);
      setWiki(updated);
      setSettings(toState(updated));
      setNotice(ru ? 'Настройки вики сохранены.' : 'Wiki settings saved.');
    } catch (caught) {
      setError(
        caught instanceof WikiApiError
          ? caught.message
          : ru
            ? 'Не удалось сохранить настройки вики.'
            : 'The Wiki settings could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleTheme(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!wiki || !theme) {
      return;
    }
    setError(null);
    setNotice(null);
    setSaving(true);

    try {
      const updated = await updateWikiTheme(wiki.id, theme);
      setTheme(updated.theme);
      setNotice(ru ? 'Тема вики сохранена.' : 'Wiki theme saved.');
    } catch (caught) {
      setError(
        caught instanceof WikiApiError
          ? caught.message
          : ru
            ? 'Не удалось сохранить тему вики.'
            : 'The Wiki theme could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleCommunity(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!wiki || !community) {
      return;
    }
    setError(null);
    setNotice(null);
    setSaving(true);
    try {
      const updated = await updateCommunitySettings(wiki.id, community);
      setCommunity(updated);
      setNotice(ru ? 'Настройки сообщества сохранены.' : 'Community settings saved.');
    } catch (caught) {
      setError(
        caught instanceof WikiApiError
          ? caught.message
          : ru
            ? 'Не удалось сохранить настройки сообщества.'
            : 'The community settings could not be saved.',
      );
    } finally {
      setSaving(false);
    }
  }

  async function handleExport() {
    if (!wiki) {
      return;
    }
    setError(null);
    setNotice(null);
    setExporting(true);

    try {
      const { blob, filename } = await exportWiki(wiki.id);
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = filename;
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
      setNotice(ru ? 'Архив вики скачан.' : 'Wiki archive downloaded.');
    } catch (caught) {
      setError(
        caught instanceof WikiApiError
          ? caught.message
          : ru
            ? 'Не удалось экспортировать архив вики.'
            : 'The Wiki archive could not be exported.',
      );
    } finally {
      setExporting(false);
    }
  }

  if (loading) {
    return (
      <div className="space-y-6" aria-busy="true" aria-live="polite">
        <Skeleton className="h-6 w-48" />
        <Skeleton className="h-52 w-full" />
        <Skeleton className="h-52 w-full" />
      </div>
    );
  }

  if (!wiki) {
    return (
      <div className="space-y-6">
        {error ? <Alert variant="danger">{error}</Alert> : null}
        <EmptyState
          icon={<Save className="size-8" aria-hidden="true" />}
          title={ru ? 'Настройки вики недоступны' : 'Wiki settings unavailable'}
          description={
            ru
              ? 'Нужно активное членство для управления вики, или вики не существует.'
              : 'You need an active membership to manage this Wiki, or the Wiki does not exist.'
          }
          action={
            <Link href="/login" className="text-sm text-accent-text underline underline-offset-4">
              {ru ? 'Войти' : 'Sign in'}
            </Link>
          }
        />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {error ? <Alert variant="danger">{error}</Alert> : null}
      {notice ? <Alert variant="success">{notice}</Alert> : null}

      <Card>
        <CardHeader>
          <CardTitle>{ru ? 'Основное' : 'General'}</CardTitle>
        </CardHeader>
        <CardContent>
          {settings ? (
            <form className="space-y-5" onSubmit={handleSettings} noValidate>
              <Input
                label={ru ? 'Название вики' : 'Wiki name'}
                name="name"
                required
                value={settings.name}
                onChange={(event) => setSettings({ ...settings, name: event.target.value })}
              />
              <Input
                label={ru ? 'Описание' : 'Description'}
                name="description"
                value={settings.description}
                onChange={(event) => setSettings({ ...settings, description: event.target.value })}
              />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="wiki-visibility" className="block text-sm font-medium text-text">
                    {ru ? 'Видимость' : 'Visibility'}
                  </label>
                  <select
                    id="wiki-visibility"
                    value={settings.visibility}
                    onChange={(event) =>
                      setSettings({
                        ...settings,
                        visibility: event.target.value as SettingsState['visibility'],
                      })
                    }
                    className="h-11 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-base text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <option value="private">{ru ? 'Приватная' : 'Private'}</option>
                    <option value="unlisted">{ru ? 'Скрытая из списков' : 'Unlisted'}</option>
                    <option value="public">{ru ? 'Публичная' : 'Public'}</option>
                  </select>
                </div>
                <Input
                  label={ru ? 'Язык вики по умолчанию' : 'Default locale'}
                  name="defaultLocale"
                  value={settings.defaultLocale}
                  onChange={(event) =>
                    setSettings({ ...settings, defaultLocale: event.target.value })
                  }
                />
              </div>
              <Button type="submit" isLoading={saving}>
                {ru ? 'Сохранить основные настройки' : 'Save general settings'}
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{ru ? 'Тема' : 'Theme'}</CardTitle>
        </CardHeader>
        <CardContent>
          {theme ? (
            <form className="space-y-5" onSubmit={handleTheme} noValidate>
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-2">
                  <label htmlFor="wiki-accent" className="block text-sm font-medium text-text">
                    {ru ? 'Акцент' : 'Accent'}
                  </label>
                  <select
                    id="wiki-accent"
                    value={theme.accent}
                    onChange={(event) =>
                      setTheme({ ...theme, accent: event.target.value as WikiTheme['accent'] })
                    }
                    className="h-11 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-base text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <option value="crimson">Crimson</option>
                    <option value="indigo">Indigo</option>
                    <option value="teal">Teal</option>
                    <option value="amber">Amber</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="wiki-color-mode" className="block text-sm font-medium text-text">
                    {ru ? 'Цветовой режим' : 'Color mode'}
                  </label>
                  <select
                    id="wiki-color-mode"
                    value={theme.colorMode}
                    onChange={(event) =>
                      setTheme({
                        ...theme,
                        colorMode: event.target.value as WikiTheme['colorMode'],
                      })
                    }
                    className="h-11 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-base text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <option value="dark">{ru ? 'Тёмный' : 'Dark'}</option>
                    <option value="light">{ru ? 'Светлый' : 'Light'}</option>
                    <option value="system">{ru ? 'Системный' : 'System'}</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="wiki-typography" className="block text-sm font-medium text-text">
                    {ru ? 'Типографика' : 'Typography'}
                  </label>
                  <select
                    id="wiki-typography"
                    value={theme.typography}
                    onChange={(event) =>
                      setTheme({
                        ...theme,
                        typography: event.target.value as WikiTheme['typography'],
                      })
                    }
                    className="h-11 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-base text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <option value="editorial">{ru ? 'Редакционная' : 'Editorial'}</option>
                    <option value="compact">{ru ? 'Компактная' : 'Compact'}</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="wiki-layout" className="block text-sm font-medium text-text">
                    {ru ? 'Макет' : 'Layout'}
                  </label>
                  <select
                    id="wiki-layout"
                    value={theme.layout}
                    onChange={(event) =>
                      setTheme({ ...theme, layout: event.target.value as WikiTheme['layout'] })
                    }
                    className="h-11 w-full rounded-[var(--radius-control)] border border-border bg-surface-1 px-3 text-base text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
                  >
                    <option value="standard">{ru ? 'Стандартный' : 'Standard'}</option>
                    <option value="wide">{ru ? 'Широкий' : 'Wide'}</option>
                  </select>
                </div>
              </div>
              <p className="text-sm text-text-muted">
                {ru
                  ? 'API проверяет акцентные цвета на контраст. Произвольный CSS не принимается.'
                  : 'Accent colors are validated for contrast by the API. Arbitrary CSS is not accepted.'}
              </p>
              <Button type="submit" isLoading={saving}>
                {ru ? 'Сохранить тему' : 'Save theme'}
              </Button>
            </form>
          ) : null}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>{ru ? 'Экспорт' : 'Export'}</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <p className="text-sm text-text-muted">
            {ru
              ? 'Владельцы и администраторы могут скачать вики как версионированный JSON-архив. Архив включает все неудалённые страницы, включая черновики, с категориями, тегами и текущей и опубликованной ревизией. Медиафайлы не включены.'
              : 'Owners and admins can download this Wiki as a versioned JSON archive. The archive includes every non-deleted page, including drafts, with categories, tags, and the current and published revision content. Media files are not included.'}
          </p>
          <Button
            type="button"
            variant="secondary"
            isLoading={exporting}
            onClick={handleExport}
            disabled={exporting}
          >
            <Download className="size-4" aria-hidden="true" />
            {ru ? 'Скачать архив вики' : 'Export Wiki archive'}
          </Button>
        </CardContent>
      </Card>

      {community ? (
        <Card>
          <CardHeader>
            <CardTitle>{ru ? 'Сообщество' : 'Community'}</CardTitle>
          </CardHeader>
          <CardContent>
            <form className="space-y-4" onSubmit={handleCommunity} noValidate>
              <div>
                <label
                  htmlFor="community-discussions"
                  className="flex items-start gap-3 text-sm text-text"
                >
                  <input
                    id="community-discussions"
                    type="checkbox"
                    checked={community.discussionsEnabled}
                    onChange={(event) =>
                      setCommunity({ ...community, discussionsEnabled: event.target.checked })
                    }
                    className="mt-1 size-4 rounded border-border accent-[var(--accent)]"
                  />
                  <span className="font-medium">{ru ? 'Включить обсуждения' : 'Enable discussions'}</span>
                </label>
                <p className="ml-7 mt-1 text-sm text-text-muted">
                  {ru
                    ? 'Посетители могут читать видимые темы; участники вики могут создавать темы и отвечать.'
                    : 'Public visitors can read visible threads; Wiki members can start threads and reply.'}
                </p>
              </div>
              <div>
                <label
                  htmlFor="community-reports"
                  className="flex items-start gap-3 text-sm text-text"
                >
                  <input
                    id="community-reports"
                    type="checkbox"
                    checked={community.reportsEnabled}
                    onChange={(event) =>
                      setCommunity({ ...community, reportsEnabled: event.target.checked })
                    }
                    className="mt-1 size-4 rounded border-border accent-[var(--accent)]"
                  />
                  <span className="font-medium">{ru ? 'Включить жалобы на контент' : 'Enable content reports'}</span>
                </label>
                <p className="ml-7 mt-1 text-sm text-text-muted">
                  {ru
                    ? 'Авторизованные читатели могут жаловаться на темы и посты модераторам вики.'
                    : 'Signed-in readers can report threads and posts to Wiki moderators.'}
                </p>
              </div>
              <Button type="submit" isLoading={saving}>
                {ru ? 'Сохранить настройки сообщества' : 'Save community settings'}
              </Button>
            </form>
          </CardContent>
        </Card>
      ) : null}
    </div>
  );
}
