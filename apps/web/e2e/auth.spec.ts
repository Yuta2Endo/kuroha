import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const PASSWORD = 'Stage03Password!';
const NEW_PASSWORD = 'Stage03Password2!';

function uniqueEmail(label: string): string {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
}

async function expectNoSeriousAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  const seriousViolations = results.violations.filter(
    (violation) => violation.impact === 'critical' || violation.impact === 'serious',
  );

  expect(seriousViolations).toEqual([]);
}

async function registerAndVerify(page: Page, email: string, displayName: string) {
  await page.goto('/register');
  await page.getByLabel('Display name').fill(displayName);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await page.getByRole('button', { name: 'Create account' }).click();

  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  const verifyLink = page.getByRole('link', { name: 'Verify this account' });
  await expect(verifyLink).toBeVisible();
  await verifyLink.click();

  await expect(page.getByText('Your email address is verified.')).toBeVisible();
  await page.getByRole('link', { name: 'Continue to sign in' }).click();
  await expect(page).toHaveURL(/\/login$/);
}

async function signIn(page: Page, email: string, password: string) {
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
}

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
    await page.getByLabel('Email').fill(email);
    await page.getByRole('button', { name: 'Send recovery link' }).click();

    const resetLink = page.getByRole('link', { name: 'Reset this password' });
    await expect(resetLink).toBeVisible();
    await resetLink.click();

    await page.getByLabel('New password', { exact: true }).fill(NEW_PASSWORD);
    await page.getByLabel('Confirm new password').fill(NEW_PASSWORD);
    await page.getByRole('button', { name: 'Reset password' }).click();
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
