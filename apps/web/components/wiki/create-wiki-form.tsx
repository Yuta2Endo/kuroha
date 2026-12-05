'use client';

import { Plus } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState, type FormEvent } from 'react';

import {
  Alert,
  Button,
  Card,
  CardContent,
  CardHeader,
  CardTitle,
  Input,
  Textarea,
} from '@kuroha/ui';

import { createWiki, WikiApiError } from '@/lib/wiki-api';
import type { Locale } from '@/lib/i18n';

const SLUG_PATTERN = /^[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])$/;

function slugify(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 63)
    .replace(/-+$/g, '');
}

export function CreateWikiForm({ locale = 'en' }: { locale?: Locale } = {}) {
  const router = useRouter();
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugEdited, setSlugEdited] = useState(false);
  const [description, setDescription] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [signedOut, setSignedOut] = useState(false);

  function handleName(value: string) {
    setName(value);
    if (!slugEdited) {
      setSlug(slugify(value));
    }
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSignedOut(false);

    if (!SLUG_PATTERN.test(slug)) {
      setError(
        'The address must be 3-63 lowercase letters, numbers, or hyphens, and cannot start or end with a hyphen.',
      );
      return;
    }

    setBusy(true);
    try {
      const wiki = await createWiki({
        name: name.trim(),
        slug,
        description: description.trim() || undefined,
      });
      router.push(`/w/${wiki.slug}/settings`);
    } catch (caught) {
      if (caught instanceof WikiApiError && caught.status === 401) {
        setSignedOut(true);
        return;
      }
      if (caught instanceof WikiApiError && caught.code === 'WIKI_SLUG_TAKEN') {
        setError('That address is already used by another Wiki. Choose a different slug.');
        return;
      }
      setError(caught instanceof Error ? caught.message : 'The Wiki could not be created.');
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>{locale==='ru' ? 'Создайте вики' : 'Create your Wiki'}</CardTitle>
      </CardHeader>
      <CardContent>
        <form onSubmit={handleSubmit} className="space-y-5">
          <div>
            <Input
              id="wiki-name"
              label={locale==='ru' ? 'Название вики' : 'Wiki name'}
              value={name}
              onChange={(event) => handleName(event.target.value)}
              maxLength={120}
              required
              placeholder="Tokyo Sound Archive"
            />
          </div>

          <div>
            <Input
              id="wiki-slug"
              label={locale==='ru' ? 'Адрес' : 'Address'}
              hint={`Your Wiki will live at kuroha.org/w/${slug || 'your-address'}. 3-63 lowercase letters, numbers, or hyphens. The address cannot be changed later without owner support.`}
              value={slug}
              onChange={(event) => {
                setSlugEdited(true);
                setSlug(event.target.value.toLowerCase());
              }}
              minLength={3}
              maxLength={63}
              pattern="[a-z0-9](?:[a-z0-9-]{1,61}[a-z0-9])"
              required
              placeholder="tokyo-sound-archive"
            />
          </div>

          <div>
            <Textarea
              id="wiki-description"
              label={locale==='ru' ? 'Назначение (необязательно)' : 'Purpose (optional)'}
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              rows={4}
              maxLength={2000}
              placeholder="One or two sentences about the subject, audience, and editorial boundary."
            />
          </div>

          {signedOut ? (
            <Alert variant="warning">
              Sign in to create a Wiki.{' '}
              <Link
                href="/login?next=/create"
                className="font-medium underline underline-offset-4 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-focus"
              >
                Go to sign in
              </Link>
            </Alert>
          ) : null}

          {error ? <Alert variant="danger">{error}</Alert> : null}

          <Button
            type="submit"
            isLoading={busy}
            leftIcon={<Plus className="size-4" aria-hidden="true" />}
          >
            {locale==='ru' ? 'Создать вики' : 'Create Wiki'}
          </Button>
        </form>
      </CardContent>
    </Card>
  );
}
