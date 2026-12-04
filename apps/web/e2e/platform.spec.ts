import { expect, test } from '@playwright/test';

import { expectNoSeriousAxeViolations, registerAndVerify, signIn, uniqueEmail } from './helpers';

test.describe('platform administration', () => {
  test('redirects anonymous visitors and denies non-staff accounts', async ({ page }) => {
    await page.goto('/platform');
    await expect(page).toHaveURL(/\/login\?next=%2Fplatform|\/login\?next=\/platform/);

    const email = uniqueEmail('platform-outsider');
    await registerAndVerify(page, email, 'Platform Outsider');
    await signIn(page, email);

    await page.goto('/platform');
    await expect(page.getByRole('heading', { name: 'Platform access required' })).toBeVisible();
    await expect(
      page.getByText(
        'This area is limited to platform administrators, support staff, and auditors.',
      ),
    ).toBeVisible();
    await expectNoSeriousAxeViolations(page);
  });
});
