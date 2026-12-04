import AxeBuilder from '@axe-core/playwright';
import { expect, type Page } from '@playwright/test';

export const PASSWORD = 'Stage03Password!';
export const NEW_PASSWORD = 'Stage03Password2!';

export function uniqueEmail(label: string): string {
  return `${label}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}@example.test`;
}

export async function expectNoSeriousAxeViolations(page: Page) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
    .analyze();

  const seriousViolations = results.violations.filter(
    (violation) => violation.impact === 'critical' || violation.impact === 'serious',
  );

  expect(seriousViolations).toEqual([]);
}

export async function addVirtualAuthenticator(page: Page) {
  const client = await page.context().newCDPSession(page);
  await client.send('WebAuthn.enable');
  await client.send('WebAuthn.addVirtualAuthenticator', {
    options: {
      protocol: 'ctap2',
      transport: 'internal',
      hasResidentKey: true,
      hasUserVerification: true,
      isUserVerified: true,
      automaticPresenceSimulation: true,
    },
  });
}

export async function registerAndVerify(page: Page, email: string, displayName: string) {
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

export async function signIn(page: Page, email: string, password = PASSWORD) {
  const submit = page.getByRole('button', { name: 'Sign in', exact: true });
  await expect(submit).toBeEnabled();
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(password);
  await submit.click();
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();
  await expect(
    page.locator('#main-content').getByRole('button', { name: 'Sign out', exact: true }),
  ).toBeVisible();
}
