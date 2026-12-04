import { Alert } from '@kuroha/ui';

import { isDemoMode } from '@/lib/env';

export function DemoBanner() {
  if (!isDemoMode) {
    return null;
  }

  return (
    <div className="border-b border-border bg-surface-1">
      <div className="mx-auto w-full max-w-7xl px-4 py-3 sm:px-6 lg:px-8">
        <Alert variant="warning" className="text-sm">
          <strong className="font-semibold">Preview build.</strong> The wikis, articles, and
          community activity shown here are sample content. Accounts, search, publishing, and tenant
          features are not enabled yet.
        </Alert>
      </div>
    </div>
  );
}
