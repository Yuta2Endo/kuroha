import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

async function expectNoSeriousAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  const seriousViolations = results.violations.filter(
    (violation) => violation.impact === 'critical' || violation.impact === 'serious',
  );

  expect(seriousViolations).toEqual([]);
}

test.describe('portal shell', () => {
  test('renders the portal and preserves the theme choice', async ({ page }) => {
    await page.goto('/');

    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Knowledge Without Boundaries',
    );
    await expect(page.getByText('Preview build.')).toBeVisible();
    await expect(page.getByRole('link', { name: 'Anime Archive' })).toBeVisible();

    const html = page.locator('html');
    await expect(html).toHaveAttribute('data-theme', 'dark');

    await page.getByRole('button', { name: 'Switch to light theme' }).click();
    await expect(html).toHaveAttribute('data-theme', 'light');

    await page.reload();
    await expect(html).toHaveAttribute('data-theme', 'light');
  });

  test('submits the search form and renders sample results', async ({ page }) => {
    await page.goto('/');

    await page.locator('#hero-search').fill('anime');
    await page.getByRole('button', { name: 'Search', exact: true }).click();

    await expect(page).toHaveURL(/\/search\?q=anime/);
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Results for');
    await expect(page.getByText('Demo search over sample content.')).toBeVisible();
    await expect(page.getByText(/sample results? across wikis/)).toBeVisible();
    await expect(page.getByRole('link', { name: 'Anime Archive' }).first()).toBeVisible();
  });

  test('paginates the discovery feed', async ({ page }) => {
    await page.goto('/discover');

    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Find your next rabbit hole',
    );
    await expect(page.getByText('Page 1 of 3')).toBeVisible();

    await page.getByRole('link', { name: 'Next' }).click();
    await expect(page).toHaveURL(/\/discover\?page=2/);
    await expect(page.getByText('Page 2 of 3')).toBeVisible();

    await page.getByRole('link', { name: 'Previous' }).click();
    await expect(page).toHaveURL(/\/discover\?page=1/);
  });

  test('renders a category and a wiki preview', async ({ page }) => {
    await page.goto('/category/animation');

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Animation');
    await expect(page.getByRole('link', { name: 'Anime Archive' }).first()).toBeVisible();

    await page.goto('/wikis/anime-archive');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Anime Archive');
    await expect(
      page.getByRole('link', { name: 'The cel animation workflow behind a cult classic' }),
    ).toBeVisible();
  });

  test('publishes route metadata', async ({ page }) => {
    await page.goto('/discover');
    await expect(page).toHaveTitle('Discover · KUROHA');
    await expect(page.locator('link[rel="canonical"]')).toHaveAttribute(
      'href',
      'https://kuroha.org/discover',
    );

    await page.goto('/wikis/anime-archive');
    await expect(page).toHaveTitle('Anime Archive · KUROHA');
  });

  test('has no horizontal overflow at 360px', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 800 });

    for (const path of ['/', '/discover', '/category/animation']) {
      await page.goto(path);
      const hasOverflow = await page.evaluate(
        () => document.documentElement.scrollWidth > document.documentElement.clientWidth,
      );
      expect(hasOverflow, `${path} should not overflow horizontally`).toBe(false);
    }
  });

  test('has no critical or serious axe violations on key portal pages', async ({ page }) => {
    for (const path of ['/', '/discover', '/search?q=anime', '/category/animation']) {
      await page.goto(path);
      await expectNoSeriousAxeViolations(page);
    }
  });

  test('opens and closes the mobile menu', async ({ page, isMobile }) => {
    test.skip(!isMobile, 'mobile-only disclosure');

    await page.goto('/');
    await page.getByRole('button', { name: 'Open menu' }).click();
    await expect(page.getByRole('navigation', { name: 'Mobile primary' })).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.getByRole('navigation', { name: 'Mobile primary' })).toBeHidden();
  });
});
