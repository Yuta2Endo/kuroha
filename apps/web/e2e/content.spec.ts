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

async function waitForPublicRevision(
  page: Page,
  wikiSlug: string,
  pageSlug: string,
  revision: number,
) {
  await expect
    .poll(async () => {
      const response = await page.request.get(
        `http://localhost:3001/api/v1/public/wikis/${wikiSlug}/pages/${pageSlug}`,
      );
      if (!response.ok()) {
        return 0;
      }
      return (await response.json()).revisionNumber as number;
    })
    .toBe(revision);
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

test.describe('content engine', () => {
  test('creates, publishes, reads, edits, and compares article revisions', async ({ page }) => {
    const email = uniqueEmail('e2e-content');
    const suffix = Date.now().toString(36);
    const slug = `content-lab-${suffix}`;
    const pageSlug = `first-notes-${suffix}`;

    await registerAndVerify(page, email, 'Content Tester');
    await signIn(page, email);

    const wiki = await createWiki(page, slug, 'Content Lab');
    await activatePublic(page, wiki);

    await page.goto(`/w/${slug}/pages/new`);
    await expect(page.getByRole('heading', { name: 'Create a page' })).toBeVisible();
    await page.getByLabel('Title').fill(`A first article ${suffix}`);
    await page.getByLabel('Page slug').fill(pageSlug);
    await page.getByLabel('Short summary').fill('A short summary for the first article.');
    await page
      .getByLabel('Article content')
      .fill('# Opening\n\nControlled **Markdown** with a [source](https://example.com).');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page).toHaveURL(new RegExp(`/w/${slug}/pages/.*/edit`));
    const pageId = new URL(page.url()).pathname.split('/pages/')[1]?.split('/')[0];
    expect(pageId).toBeTruthy();

    await page.getByRole('heading', { name: 'Edit this page' }).waitFor();
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText(/Published revision/)).toBeVisible();
    await waitForPublicRevision(page, slug, pageSlug, 1);

    await page.goto(`/w/${slug}/wiki/${pageSlug}`);
    await expect(page.getByRole('heading', { name: `A first article ${suffix}` })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Opening' })).toBeVisible();
    await expect(page.locator('article').getByText('Controlled Markdown with a')).toBeVisible();
    await expect(page.getByRole('link', { name: 'source' })).toHaveAttribute(
      'href',
      'https://example.com',
    );
    await expect(page.locator('article').getByText('Content Tester')).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    const searchTerm = encodeURIComponent(`first article ${suffix}`);
    await page.goto(`/search?q=${searchTerm}`);
    await expect(
      page.getByRole('link', { name: `A first article ${suffix}` }).first(),
    ).toBeVisible();
    await page.goto(`/w/${slug}/search?q=${searchTerm}`);
    await expect(
      page.getByRole('link', { name: `A first article ${suffix}` }).first(),
    ).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.goto(`/w/${slug}/pages/${pageId}/edit`);
    await expect(page.getByRole('heading', { name: 'Edit this page' })).toBeVisible();
    await page
      .getByLabel('Article content')
      .fill('# Opening\n\nRevised **Markdown** with a new claim.');
    await page.getByRole('button', { name: 'Save draft' }).click();
    await expect(page.getByText(/Saved revision/)).toBeVisible();
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText(/Published revision/)).toBeVisible();

    await waitForPublicRevision(page, slug, pageSlug, 2);

    await page.goto(`/w/${slug}/wiki/${pageSlug}`);
    await expect(page.getByText('Revised')).toBeVisible();

    await page.goto(`/w/${slug}/pages/${pageId}/history`);
    await expect(page.getByRole('heading', { name: 'Every revision is preserved' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Revision 1' })).toBeVisible();
    await page.getByRole('button', { name: 'Compare to current' }).last().click();
    await expect(page.getByText(/Revision 1 compared with/)).toBeVisible();
  });
});
