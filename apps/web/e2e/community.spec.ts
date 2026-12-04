import { expect, test, type Page } from '@playwright/test';

import { expectNoSeriousAxeViolations, registerAndVerify, signIn, uniqueEmail } from './helpers';

type Wiki = { id: string; slug: string; name: string };

async function createPublicWiki(page: Page, slug: string): Promise<Wiki> {
  const response = await page.request.post('http://localhost:3001/api/v1/wikis', {
    data: { slug, name: 'Community Lab' },
  });
  expect(response.status()).toBe(201);
  const wiki = (await response.json()) as Wiki;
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
  return wiki;
}

async function createPublishedPage(page: Page, wikiId: string, slug: string): Promise<string> {
  const response = await page.request.post(`http://localhost:3001/api/v1/wikis/${wikiId}/pages`, {
    data: {
      title: 'Community article',
      slug,
      summary: 'An article with a talk page.',
      content: '# Community\n\nArticle body.',
    },
  });
  expect(response.status()).toBe(201);
  const pageId = (await response.json()).id as string;
  expect(
    (
      await page.request.post(
        `http://localhost:3001/api/v1/wikis/${wikiId}/pages/${pageId}/publish`,
      )
    ).status(),
  ).toBe(201);
  return pageId;
}

test.describe('community and moderation surfaces', () => {
  test('creates a talk thread, replies, and loads moderation and notification surfaces', async ({
    page,
  }) => {
    const email = uniqueEmail('e2e-community');
    const suffix = Date.now().toString(36);
    const slug = `community-lab-${suffix}`;
    const pageSlug = `community-article-${suffix}`;

    await registerAndVerify(page, email, 'Community Tester');
    await signIn(page, email);
    const wiki = await createPublicWiki(page, slug);
    await createPublishedPage(page, wiki.id, pageSlug);

    await page.goto(`/w/${slug}/talk/${pageSlug}`);
    await expect(page.getByRole('heading', { name: 'Talk: Community article' })).toBeVisible();

    await page.getByLabel('Thread title').fill('A community thread');
    await page
      .getByLabel('Opening message')
      .fill('A thread body with <script>alert(1)</script> escaped.');
    await page.getByRole('button', { name: 'Create thread' }).click();
    await expect(page.getByRole('heading', { name: 'A community thread' })).toBeVisible();
    await expect(page.getByText('<script>alert(1)</script>', { exact: false })).toBeVisible();

    await page.getByLabel('Reply').fill('A useful reply.');
    await page.getByRole('button', { name: 'Post reply' }).click();
    await expect(page.getByText('A useful reply.')).toBeVisible();

    await expectNoSeriousAxeViolations(page);

    await page.goto(`/w/${slug}/moderation`);
    await expect(page.getByRole('heading', { name: 'Community reports' })).toBeVisible();
    await expect(page.getByText('No reports in this view.')).toBeVisible();
    await expectNoSeriousAxeViolations(page);

    await page.goto('/account/notifications');
    await expect(page.getByRole('heading', { name: 'Notifications', level: 1 })).toBeVisible();
    await expect(page.getByText('No notifications')).toBeVisible();
    await expectNoSeriousAxeViolations(page);
  });
});
