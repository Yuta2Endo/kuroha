import { expect, test } from '@playwright/test';

import { addVirtualAuthenticator, registerAndVerify, signIn, uniqueEmail } from './helpers';

test.describe('passkeys', () => {
  test('registers a passkey and signs in with it', async ({ page }) => {
    const email = uniqueEmail('e2e-passkey');
    await addVirtualAuthenticator(page);

    await registerAndVerify(page, email, 'Passkey Tester');
    await signIn(page, email);

    await page.getByLabel('Passkey name').fill('E2E laptop');
    await page.getByRole('button', { name: 'Add a passkey' }).click();
    await expect(page.getByText('Passkey added. You can now use it to sign in.')).toBeVisible();
    await expect(page.getByText('E2E laptop')).toBeVisible();
    await expect(page.getByText('1 registered')).toBeVisible();

    await page.getByRole('button', { name: 'Sign out', exact: true }).first().click();
    await expect(page).toHaveURL(/\/$/);

    await page.goto('/login');
    await page.getByRole('button', { name: 'Sign in with a passkey' }).click();
    await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
    await expect(page.getByText('Signed in (passkey)')).toBeVisible();
  });
});
