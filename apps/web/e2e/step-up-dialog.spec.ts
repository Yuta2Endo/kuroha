import { expect, test, type Page } from '@playwright/test';

import {
  expectNoSeriousAxeViolations,
  PASSWORD,
  registerAndVerify,
  signIn,
  uniqueEmail,
} from './helpers';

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
});
