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
  const submit = page.getByRole('button', { name: 'Create account' });
  await expect(submit).toBeEnabled();
  await page.getByLabel('Display name').fill(displayName);
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByLabel('Confirm password').fill(PASSWORD);
  await submit.click();

  await expect(page.getByRole('heading', { name: 'Check your email' })).toBeVisible();
  const verifyLink = page.getByRole('link', { name: 'Verify this account' });
  await expect(verifyLink).toBeVisible();
  await verifyLink.click();

  await expect(page).toHaveURL(/\/login\?verified=1/);
  await expect(page.getByText('Your email address is verified.')).toBeVisible();
}

async function signIn(page: Page, email: string, password: string) {
  const submit = page.getByRole('button', { name: 'Sign in' });
  await expect(submit).toBeEnabled();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await submit.click();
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

    const apiResponse = await page.request.get('http://localhost:3001/api/v1/users/me');
    expect(apiResponse.status()).toBe(200);
    const apiUser = (await apiResponse.json()) as { email: string };
    expect(apiUser.email).toBe(email);

    const wikiResponse = await page.request.post('http://localhost:3001/api/v1/wikis', {
      data: {
        slug: `e2e-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
        name: 'E2E Wiki',
      },
      headers: { Origin: 'http://localhost:3000' },
    });
    expect(wikiResponse.status()).toBe(201);
    const wiki = (await wikiResponse.json()) as { id: string };
    const ownWiki = await page.request.get(`http://localhost:3001/api/v1/wikis/${wiki.id}`);
    expect(ownWiki.status()).toBe(200);

    await page.getByLabel('Display name').fill('E2E Updated');
    await page.getByRole('button', { name: 'Save profile' }).click();
    await expect(page.getByText('Profile and preferences saved.')).toBeVisible();

    await page.locator('#main-content').getByRole('button', { name: 'Sign out' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText(
      'Knowledge Without Boundaries',
    );
    const afterSignOut = await page.request.get(`http://localhost:3001/api/v1/wikis/${wiki.id}`);
    expect(afterSignOut.status()).toBe(401);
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
