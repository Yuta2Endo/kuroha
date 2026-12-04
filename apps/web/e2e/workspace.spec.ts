import { expect, test, type Page } from '@playwright/test';

import { expectNoSeriousAxeViolations, registerAndVerify, signIn, uniqueEmail } from './helpers';

type Wiki = { id: string; slug: string; name: string };

async function createWiki(page: Page, slug: string, name: string): Promise<Wiki> {
  const response = await page.request.post('http://localhost:3001/api/v1/wikis', {
    data: { slug, name },
  });
  expect(response.status()).toBe(201);
  return (await response.json()) as Wiki;
}

async function activatePublic(page: Page, wiki: Wiki) {
  expect(
    (await page.request.post(`http://localhost:3001/api/v1/wikis/${wiki.id}/activate`)).status(),
  ).toBe(201);
  expect(
    (
      await page.request.patch(`http://localhost:3001/api/v1/wikis/${wiki.id}`, {
        data: { visibility: 'public' },
      })
    ).status(),
  ).toBe(200);
}

async function setTheme(page: Page, wiki: Wiki, accent: 'crimson' | 'indigo' | 'teal' | 'amber') {
  const response = await page.request.patch(`http://localhost:3001/api/v1/wikis/${wiki.id}/theme`, {
    data: { accent, colorMode: 'dark', typography: 'editorial', layout: 'standard' },
  });
  expect(response.status()).toBe(200);
}

test.describe('wiki workspace', () => {
  test('renders independent Wiki identities and themes, and persists theme settings', async ({
    page,
  }) => {
    const email = uniqueEmail('e2e-workspace');
    const suffix = Date.now().toString(36);
    const slugA = `teal-archive-${suffix}`;
    const slugB = `amber-notes-${suffix}`;

    await registerAndVerify(page, email, 'Workspace Tester');
    await signIn(page, email);

    const wikiA = await createWiki(page, slugA, 'Teal Archive');
    const wikiB = await createWiki(page, slugB, 'Amber Notes');
    await activatePublic(page, wikiA);
    await activatePublic(page, wikiB);
    await setTheme(page, wikiA, 'teal');
    await setTheme(page, wikiB, 'amber');

    await page.goto(`/w/${slugA}`);
    await expect(page.getByRole('heading', { name: 'Teal Archive' })).toBeVisible();
    await expect(page.locator('[data-wiki-accent="teal"]')).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.goto(`/w/${slugB}`);
    await expect(page.getByRole('heading', { name: 'Amber Notes' })).toBeVisible();
    await expect(page.locator('[data-wiki-accent="amber"]')).toBeVisible();

    await page.goto(`/w/${slugA}/settings`);
    await expect(page.getByRole('heading', { name: 'Manage this Wiki' })).toBeVisible();
    await page.getByLabel('Accent').selectOption('indigo');
    await page.getByRole('button', { name: 'Save theme' }).click();
    await expect(page.getByText('Wiki theme saved.')).toBeVisible();

    await page.goto(`/w/${slugA}`);
    await expect(page.locator('[data-wiki-accent="indigo"]')).toBeVisible();

    await page.goto(`/w/${slugB}`);
    await expect(page.locator('[data-wiki-accent="amber"]')).toBeVisible();

    await page.goto(`http://${slugA}.localhost:3000/`);
    await expect(page.getByRole('heading', { name: 'Teal Archive' })).toBeVisible();
  });

  test('downloads a Wiki archive from settings', async ({ page }) => {
    const email = uniqueEmail('e2e-export');
    const slug = `export-${Date.now().toString(36)}`;

    await registerAndVerify(page, email, 'Export Tester');
    await signIn(page, email);

    const wiki = await createWiki(page, slug, 'Export Archive');
    const pageResponse = await page.request.post(
      `http://localhost:3001/api/v1/wikis/${wiki.id}/pages`,
      {
        data: {
          title: 'Exported draft',
          slug: 'exported-draft',
          summary: 'A draft that must be present in the archive.',
          content: '# Exported\n\nArchive body.',
        },
      },
    );
    expect(pageResponse.status()).toBe(201);

    await page.goto(`/w/${slug}/settings`);
    await expect(page.getByRole('heading', { name: 'Manage this Wiki' })).toBeVisible();

    const [download] = await Promise.all([
      page.waitForEvent('download'),
      page.getByRole('button', { name: 'Export Wiki archive' }).click(),
    ]);

    expect(download.suggestedFilename()).toMatch(
      new RegExp(`^${slug}-export-\\d{4}-\\d{2}-\\d{2}\\.json$`),
    );

    const stream = await download.createReadStream();
    let contents = '';
    for await (const chunk of stream) {
      contents += chunk.toString();
    }

    const archive = JSON.parse(contents) as {
      format: string;
      formatVersion: number;
      pageCount: number;
      wiki: { slug: string };
      pages: Array<{ slug: string; currentRevision: { contentSource: string } }>;
    };

    expect(archive.format).toBe('kuroha.wiki-archive');
    expect(archive.formatVersion).toBe(1);
    expect(archive.pageCount).toBe(1);
    expect(archive.wiki.slug).toBe(slug);
    expect(archive.pages[0]?.slug).toBe('exported-draft');
    expect(archive.pages[0]?.currentRevision.contentSource).toContain('Archive body.');
  });

  test('does not expose a private Wiki through the public route', async ({ page }) => {
    const email = uniqueEmail('e2e-private');
    await registerAndVerify(page, email, 'Private Tester');
    await signIn(page, email);

    const wiki = await createWiki(page, `private-${Date.now().toString(36)}`, 'Private Notes');
    await page.goto(`/w/${wiki.slug}`);
    await expect(page.getByText('Page not found')).toBeVisible();
  });
});
