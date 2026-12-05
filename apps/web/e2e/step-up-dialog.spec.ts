import { expect, test, type Page } from '@playwright/test';

import {
  addVirtualAuthenticator,
  expectNoSeriousAxeViolations,
  PASSWORD,
  registerAndVerify,
  signIn,
  uniqueEmail,
} from './helpers';
import { totpCode } from './totp';

const STEP_UP_ORIGIN = 'http://localhost:3002';

async function createWiki(page: Page, name: string, slug: string) {
  await page.goto('/create');
  await page.getByLabel('Wiki name').fill(name);
  await expect(page.getByLabel('Address')).toHaveValue(slug);
  await page.getByRole('button', { name: 'Create Wiki' }).click();
  await expect(page).toHaveURL(new RegExp(`/w/${slug}/settings$`));
  await expect(page.getByRole('heading', { name: 'Manage this Wiki' })).toBeVisible();
}

async function openStepUpDialog(page: Page) {
  await page.getByLabel('Accent').selectOption('indigo');
  await page.getByRole('button', { name: 'Save theme' }).click();

  const dialog = page.getByRole('dialog', { name: 'Confirm this action' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('To change Wiki settings');
  return dialog;
}

async function enableTotp(page: Page, email: string): Promise<string> {
  const enable = await page.request.post(`${STEP_UP_ORIGIN}/api/auth/two-factor/enable`, {
    headers: { origin: STEP_UP_ORIGIN },
    data: { password: PASSWORD },
  });
  expect(enable.status()).toBe(200);
  const enrolment = (await enable.json()) as { totpURI: string };
  const secret = new URL(enrolment.totpURI).searchParams.get('secret');
  if (!secret) {
    throw new Error('The TOTP enrolment did not include a secret.');
  }

  const verify = await page.request.post(`${STEP_UP_ORIGIN}/api/auth/two-factor/verify-totp`, {
    headers: { origin: STEP_UP_ORIGIN },
    data: { code: totpCode(secret) },
  });
  expect(verify.status()).toBe(200);

  await page.request.post(`${STEP_UP_ORIGIN}/api/auth/sign-out`, {
    headers: { origin: STEP_UP_ORIGIN },
  });

  await page.goto('/login');
  await page.getByLabel('Email').fill(email);
  await page.getByLabel('Password', { exact: true }).fill(PASSWORD);
  await page.getByRole('button', { name: 'Sign in', exact: true }).click();
  await expect(page.getByLabel('Authentication code')).toBeVisible();
  await page.getByLabel('Authentication code').fill(totpCode(secret));
  await page.getByRole('button', { name: 'Verify and sign in' }).click();
  await expect(page.getByRole('heading', { name: 'Your account' })).toBeVisible();

  return secret;
}

test.describe('step-up confirmation dialog', () => {
  test('confirms the exact action and retries the request once', async ({ page }) => {
    const email = uniqueEmail('e2e-step-up-confirm');
    const suffix = Date.now().toString(36);
    const slug = `step-up-confirm-${suffix}`;

    await registerAndVerify(page, email, 'Step Up Confirmer');
    await signIn(page, email);
    await createWiki(page, `Step Up Confirm ${suffix}`, slug);

    await expect(page.getByLabel('Accent')).toHaveValue('crimson');
    const dialog = await openStepUpDialog(page);
    await expectNoSeriousAxeViolations(page);

    await dialog.getByLabel('Password', { exact: true }).fill(PASSWORD);
    await dialog.getByRole('button', { name: 'Confirm' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText('Wiki theme saved.')).toBeVisible();

    await page.reload();
    await expect(page.getByLabel('Accent')).toHaveValue('indigo');

    await page.goto('/account');
    await expect(page.getByText(/Unlocked until/)).toBeVisible();
    await expect(page.getByText('change Wiki settings', { exact: true })).toBeVisible();

    await page.getByRole('button', { name: 'Lock now' }).click();
    await expect(page.getByText('Locked', { exact: true })).toBeVisible();
    await expect(
      page.getByText('Every confirmation for this session has been cleared.'),
    ).toBeVisible();
  });

  test('confirms with an authenticator code', async ({ page }) => {
    const email = uniqueEmail('e2e-step-up-totp');
    const suffix = Date.now().toString(36);
    const slug = `step-up-totp-${suffix}`;

    await registerAndVerify(page, email, 'Step Up TOTP');
    await signIn(page, email);
    const secret = await enableTotp(page, email);
    await createWiki(page, `Step Up TOTP ${suffix}`, slug);

    const dialog = await openStepUpDialog(page);
    await dialog.getByRole('button', { name: 'Authenticator code' }).click();
    await dialog.getByLabel('Authenticator code').fill(totpCode(secret));
    await dialog.getByRole('button', { name: 'Confirm' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText('Wiki theme saved.')).toBeVisible();
  });

  test('confirms with a passkey', async ({ page }) => {
    const email = uniqueEmail('e2e-step-up-passkey');
    const suffix = Date.now().toString(36);
    const slug = `step-up-passkey-${suffix}`;

    await addVirtualAuthenticator(page);
    await registerAndVerify(page, email, 'Step Up Passkey');
    await signIn(page, email);

    await page.getByLabel('Passkey name').fill('E2E step-up key');
    await page.getByRole('button', { name: 'Add a passkey' }).click();
    await expect(page.getByText('Passkey added. You can now use it to sign in.')).toBeVisible();

    await createWiki(page, `Step Up Passkey ${suffix}`, slug);

    const dialog = await openStepUpDialog(page);
    await dialog.getByRole('button', { name: 'Passkey' }).click();
    await dialog.getByRole('button', { name: 'Confirm' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText('Wiki theme saved.')).toBeVisible();
  });

  test('cancelling the dialog leaves the action unsaved and writes no grant', async ({ page }) => {
    const email = uniqueEmail('e2e-step-up-cancel');
    const suffix = Date.now().toString(36);
    const slug = `step-up-cancel-${suffix}`;

    await registerAndVerify(page, email, 'Step Up Canceller');
    await signIn(page, email);
    await createWiki(page, `Step Up Cancel ${suffix}`, slug);

    const dialog = await openStepUpDialog(page);
    await dialog.getByRole('button', { name: 'Cancel' }).click();

    await expect(dialog).toBeHidden();
    await expect(page.getByText('The Wiki theme could not be saved.')).toBeVisible();

    await page.reload();
    await expect(page.getByLabel('Accent')).toHaveValue('crimson');

    await page.goto('/account');
    await expect(page.getByText('Locked', { exact: true })).toBeVisible();
    await expect(page.getByText('change Wiki settings', { exact: true })).toBeHidden();
  });

  test('Escape cancels the dialog without writing a grant', async ({ page }) => {
    const email = uniqueEmail('e2e-step-up-escape');
    const suffix = Date.now().toString(36);
    const slug = `step-up-escape-${suffix}`;

    await registerAndVerify(page, email, 'Step Up Escape');
    await signIn(page, email);
    await createWiki(page, `Step Up Escape ${suffix}`, slug);

    const dialog = await openStepUpDialog(page);
    await page.keyboard.press('Escape');

    await expect(dialog).toBeHidden();
    await expect(page.getByText('The Wiki theme could not be saved.')).toBeVisible();

    await page.reload();
    await expect(page.getByLabel('Accent')).toHaveValue('crimson');

    await page.goto('/account');
    await expect(page.getByText('Locked', { exact: true })).toBeVisible();
  });

  test('keeps keyboard focus inside the dialog', async ({ page }) => {
    const email = uniqueEmail('e2e-step-up-focus');
    const suffix = Date.now().toString(36);
    const slug = `step-up-focus-${suffix}`;

    await registerAndVerify(page, email, 'Step Up Focus');
    await signIn(page, email);
    await createWiki(page, `Step Up Focus ${suffix}`, slug);

    const dialog = await openStepUpDialog(page);
    const focusIsInside = () => dialog.evaluate((node) => node.contains(document.activeElement));

    expect(await focusIsInside()).toBe(true);

    for (let index = 0; index < 8; index += 1) {
      await page.keyboard.press('Tab');
      expect(await focusIsInside()).toBe(true);
    }

    for (let index = 0; index < 8; index += 1) {
      await page.keyboard.press('Shift+Tab');
      expect(await focusIsInside()).toBe(true);
    }

    await dialog.getByRole('button', { name: 'Cancel' }).click();
    await expect(dialog).toBeHidden();
  });
});
