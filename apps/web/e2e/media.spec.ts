import { expect, test, type Page } from '@playwright/test';

import { expectNoSeriousAxeViolations, registerAndVerify, signIn, uniqueEmail } from './helpers';

const IMAGE = Buffer.from(
  '/9j/2wBDAAYEBQYFBAYGBQYHBwYIChAKCgkJChQODwwQFxQYGBcUFhYaHSUfGhsjHBYWICwgIyYnKSopGR8tMC0oMCUoKSj/2wBDAQcHBwoIChMKChMoGhYaKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCgoKCj/wAARCABAAEADASIAAhEBAxEB/8QAFQABAQAAAAAAAAAAAAAAAAAAAAb/xAAUEAEAAAAAAAAAAAAAAAAAAAAA/8QAFQEBAQAAAAAAAAAAAAAAAAAAAAb/xAAUEQEAAAAAAAAAAAAAAAAAAAAA/9oADAMBAAIRAxEAPwCPAVaNAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAf/2Q==',
  'base64',
);

type Wiki = { id: string; slug: string; name: string };

async function createPublicWiki(page: Page, slug: string): Promise<Wiki> {
  const response = await page.request.post('http://localhost:3001/api/v1/wikis', {
    data: { slug, name: 'Media Lab' },
  });
  expect(response.status()).toBe(201);
  const wiki = (await response.json()) as Wiki;
  expect(
    (
      await page.request.patch(`http://localhost:3001/api/v1/wikis/${wiki.id}`, {
        data: { visibility: 'public' },
      })
    ).status(),
  ).toBe(200);
  expect(
    (await page.request.post(`http://localhost:3001/api/v1/wikis/${wiki.id}/activate`)).status(),
  ).toBe(201);
  return wiki;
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

test.describe('media pipeline', () => {
  test('uploads an image in the editor and renders it through the controlled media route', async ({
    page,
  }) => {
    const email = uniqueEmail('e2e-media');
    const suffix = Date.now().toString(36);
    const slug = `media-lab-${suffix}`;
    const pageSlug = `image-notes-${suffix}`;

    await registerAndVerify(page, email, 'Media Tester');
    await signIn(page, email);
    await createPublicWiki(page, slug);

    await page.goto(`/w/${slug}/pages/new`);
    await page.getByLabel('Title').fill(`Image article ${suffix}`);
    await page.getByLabel('Page slug').fill(pageSlug);
    await page.getByLabel('Article content').fill('# Image notes\n\nBefore the image.');

    await page.locator('#editor-image-upload').setInputFiles({
      name: 'sample.jpg',
      mimeType: 'image/jpeg',
      buffer: IMAGE,
    });
    await expect(page.getByText('Image uploaded.')).toBeVisible();
    await expect(page.getByLabel('Article content')).toHaveValue(/!\[sample\]\(\/api\/media\//);

    await page.getByRole('button', { name: 'Save draft' }).click();
    await page.getByRole('heading', { name: 'Edit this page' }).waitFor();
    await page.getByRole('button', { name: 'Publish' }).click();
    await expect(page.getByText(/Published revision/)).toBeVisible();
    await waitForPublicRevision(page, slug, pageSlug, 1);

    await page.goto(`/w/${slug}/wiki/${pageSlug}`);
    const image = page.locator('article img');
    await expect(image).toBeVisible();
    const src = await image.getAttribute('src');
    expect(src).toMatch(new RegExp(`^/api/media/${slug}/`));
    await expect
      .poll(async () => image.evaluate((element) => (element as HTMLImageElement).naturalWidth))
      .toBeGreaterThan(0);

    const mediaResponse = await page.request.get(`http://localhost:3000${src}`);
    expect(mediaResponse.status()).toBe(200);
    expect(mediaResponse.headers()['content-type']).toContain('image/webp');
    await expectNoSeriousAxeViolations(page);
  });
});
