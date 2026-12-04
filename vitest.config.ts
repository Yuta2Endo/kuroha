import { fileURLToPath } from 'node:url';

import { defineConfig } from 'vitest/config';

const resolveFromRoot = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  resolve: {
    alias: {
      '@kuroha/config': resolveFromRoot('./packages/config/src'),
      '@kuroha/contracts': resolveFromRoot('./packages/contracts/src'),
      '@kuroha/ui': resolveFromRoot('./packages/ui/src'),
    },
  },
  test: {
    environment: 'jsdom',
    setupFiles: ['./vitest.setup.ts'],
    include: [
      'packages/config/src/**/*.test.ts',
      'packages/contracts/src/**/*.test.ts',
      'packages/ui/src/**/*.test.{ts,tsx}',
      'apps/web/**/*.test.{ts,tsx}',
      'apps/worker/src/**/*.test.ts',
    ],
    exclude: ['**/node_modules/**', '**/.next/**', '**/dist/**', '**/e2e/**'],
    css: false,
  },
});
