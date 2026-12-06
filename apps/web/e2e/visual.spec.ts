import { expect, test } from '@playwright/test';

// Visual regressions compare full-page screenshots of public routes in both
// themes. The default snapshot name includes the OS, so baselines are
// platform-specific: generate them on the platform you run them on with
//   pnpm exec playwright test --project=visual --update-snapshots
// and skip them in CI until a matching baseline set exists there.
test.skip(Boolean(process.env.CI), 'Visual baselines are platform-specific and skipped in CI.');

const themes = ['dark', 'light'] as const;

const routes = [
  { name: 'home', path: '/', fullPage: true },
  { name: 'discover', path: '/discover', fullPage: true },
  { name: 'wikis', path: '/wikis', fullPage: true },
  { name: 'wiki', path: '/wikis/anime-archive', fullPage: true },
  { name: 'search', path: '/search?q=anime', fullPage: true },
  { name: 'categories', path: '/categories', fullPage: true },
  { name: 'community', path: '/community', fullPage: true },
  { name: 'design', path: '/design', fullPage: false },
] as const;

for (const theme of themes) {
  test.describe(theme, () => {
    for (const route of routes) {
      test(route.name, async ({ page, baseURL }) => {
        await page.context().addCookies([{ name: 'kuroha-theme', value: theme, url: baseURL! }]);
        await page.goto(route.path, { waitUntil: 'networkidle' });
        await page.evaluate(async () => {
          await document.fonts.ready;
        });

        await expect(page).toHaveScreenshot(`${theme}-${route.name}.png`, {
          fullPage: route.fullPage,
          animations: 'disabled',
          caret: 'hide',
          maxDiffPixelRatio: 0.02,
        });
      });
    }
  });
}
