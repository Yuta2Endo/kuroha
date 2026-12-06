import { chromium } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const base = process.env.BASE_URL ?? 'http://localhost:3000';
const routes = [
  '/',
  '/discover',
  '/wikis',
  '/categories',
  '/community',
  '/statistics',
  '/search?q=wiki',
  '/design',
  '/missing-page',
];
const themes = ['dark', 'light'];

const browser = await chromium.launch();
let failures = 0;

for (const theme of themes) {
  const context = await browser.newContext();
  await context.addCookies([{ name: 'kuroha-theme', value: theme, url: base }]);

  for (const route of routes) {
    const page = await context.newPage();
    await page.goto(base + route, { waitUntil: 'networkidle' });
    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
      .analyze();

    if (results.violations.length === 0) {
      console.log(`${theme} ${route}: clean`);
    } else {
      console.log(
        `${theme} ${route}: ${results.violations
          .map((violation) => `${violation.id}(${violation.impact}) x${violation.nodes.length}`)
          .join(', ')}`,
      );
      for (const violation of results.violations) {
        for (const node of violation.nodes) {
          console.log(`  ${violation.id}: ${node.target.join(' ')}`);
        }
      }
      if (
        results.violations.some((violation) => ['serious', 'critical'].includes(violation.impact))
      ) {
        failures += 1;
      }
    }

    await page.close();
  }

  await context.close();
}

await browser.close();
process.exitCode = failures > 0 ? 1 : 0;
