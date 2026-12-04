import { expect, test } from '@playwright/test';

import {
  expectNoSeriousAxeViolations,
  NEW_PASSWORD,
  PASSWORD,
  registerAndVerify,
  signIn,
  uniqueEmail,
} from './helpers';

test.describe('identity flows', () => {
  test('registers, verifies, signs in, updates profile, and signs out', async ({
    page,
    isMobile,
  }) => {
    const email = uniqueEmail('e2e-profile');

    await registerAndVerify(page, email, 'E2E Tester');
    await signIn(page, email, PASSWORD);

    await expect(page.getByText(email)).toBeVisible();
    await expect(page.getByText('Current', { exact: true })).toBeVisible();

    const apiResponse = await page.request.get('http://localhost:3001/api/v1/users/me');
    expect(apiResponse.status()).toBe(200);
    const apiUser = (await apiResponse.json()) as { email: string };
    expect(apiUser.email).toBe(email);

    await page.getByLabel('Display name').fill('E2E Updated');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Profile and preferences saved.')).toBeVisible();

    await page.locator('#main-content').getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Knowledge Without Boundaries',
    );
    if (isMobile) {
      await page.getByRole('button', { name: 'Open menu' }).click();
    }
    await expect(page.getByRole('link', { name: 'Sign in' }).first()).toBeVisible();
  });

  test('requests and completes password recovery', async ({ page }) => {
    const email = uniqueEmail('e2e-recovery');

    await registerAndVerify(page, email, 'Recovery Tester');
    await signIn(page, email, PASSWORD);

    await page.locator('#main-content').getByRole('button', { name: 'Sign out' }).click();
    await page.goto('/forgot-password');
    const send = page.getByRole('button', { name: 'Send recovery link' });
    await expect(send).toBeEnabled();
    await page.getByLabel('Email').fill(email);
    await send.click();

    const resetLink = page.getByRole('link', { name: 'Reset this password' });
    await expect(resetLink).toBeVisible();
    await resetLink.click();

    const reset = page.getByRole('button', { name: 'Reset password' });
    await expect(reset).toBeEnabled();
    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
    await reset.click();
    await expect(
      page.getByText('Your password has been reset and existing sessions were revoked.'),
    ).toBeVisible();

    await page.getByRole('link', { name: 'Sign in with the new password' }).click();
    await signIn(page, email, NEW_PASSWORD);
  });

  test('login and registration pages have no critical axe violations', async ({ page }) => {
    await page.goto('/login');
    await expectNoSeriousAxeViolations(page);

    await page.goto('/register');
    await expectNoSeriousAxeViolations(page);
  });
});
