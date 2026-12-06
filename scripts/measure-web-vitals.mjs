import { chromium } from '@playwright/test';

// Usage: pnpm perf:web
// Optional: BASE_URL, ROUTES (comma-separated), MAX_LCP_MS (fails the run over budget).
const base = process.env.BASE_URL ?? 'http://localhost:3000';
const routes = process.env.ROUTES?.split(',') ?? [
  '/',
  '/discover',
  '/wikis',
  '/wikis/anime-archive',
  '/search?q=anime',
  '/design',
];

const browser = await chromium.launch();
const rows = [];

for (const route of routes) {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });

  await page.addInitScript(() => {
    window.__kurohaVitals = { lcp: 0, cls: 0 };
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        window.__kurohaVitals.lcp = entry.startTime;
      }
    }).observe({ type: 'largest-contentful-paint', buffered: true });
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        if (!entry.hadRecentInput) {
          window.__kurohaVitals.cls += entry.value;
        }
      }
    }).observe({ type: 'layout-shift', buffered: true });
  });

  await page.goto(base + route, { waitUntil: 'networkidle' });
  await page.waitForTimeout(500);

  const metrics = await page.evaluate(() => {
    const navigation = performance.getEntriesByType('navigation')[0];
    const resources = performance.getEntriesByType('resource');
    const transferBytes = resources.reduce((total, entry) => total + (entry.transferSize || 0), 0);

    return {
      ttfb: navigation.responseStart,
      domContentLoaded: navigation.domContentLoadedEventEnd,
      load: navigation.loadEventEnd,
      requests: resources.length,
      transferKb: Math.round(transferBytes / 1024),
      lcp: window.__kurohaVitals.lcp,
      cls: window.__kurohaVitals.cls,
    };
  });

  rows.push({
    route,
    ttfb: Math.round(metrics.ttfb),
    dcl: Math.round(metrics.domContentLoaded),
    load: Math.round(metrics.load),
    requests: metrics.requests,
    transferKb: metrics.transferKb,
    lcp: Math.round(metrics.lcp),
    cls: Number(metrics.cls.toFixed(3)),
  });

  await page.close();
}

await browser.close();

console.table(rows);

const slowest = rows.reduce((worst, row) => (row.lcp > worst.lcp ? row : worst), rows[0]);
console.log(`\nSlowest LCP: ${slowest.route} at ${slowest.lcp} ms`);

if (process.env.MAX_LCP_MS) {
  const budget = Number(process.env.MAX_LCP_MS);
  const overBudget = rows.filter((row) => row.lcp > budget);
  if (overBudget.length > 0) {
    console.error(
      `LCP budget ${budget} ms exceeded on: ${overBudget.map((row) => `${row.route} (${row.lcp} ms)`).join(', ')}`,
    );
    process.exitCode = 1;
  }
}
