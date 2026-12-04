import { expect, test } from '@playwright/test';

import { expectNoSeriousAxeViolations, registerAndVerify, signIn, uniqueEmail } from './helpers';

test.describe('beta program', () => {
  test('creates a Wiki from the create form and sends feedback', async ({ page }) => {
    const email = uniqueEmail('beta-participant');
    const suffix = Date.now().toString(36);
    const name = `Beta Archive ${suffix}`;
    const slug = `beta-archive-${suffix}`;

    await registerAndVerify(page, email, 'Beta Participant');
    await signIn(page, email);

    await page.goto('/create');
    await expectNoSeriousAxeViolations(page);

    await page.getByLabel('Wiki name').fill(name);
    await expect(page.getByLabel('Address')).toHaveValue(slug);
    await page
      .getByLabel('Purpose (optional)')
      .fill('A beta Wiki created through the public form.');
    await page.getByRole('button', { name: 'Create Wiki' }).click();

    await expect(page).toHaveURL(new RegExp(`/w/${slug}/settings$`));
    await expect(page.getByRole('heading', { name: 'Manage this Wiki' })).toBeVisible();
    await expect(page.getByLabel('Wiki name')).toHaveValue(name);

    await page.goto('/feedback');
    await expectNoSeriousAxeViolations(page);
    await expect(page.getByLabel('Page (optional)')).toHaveValue(/^\/feedback/);

    await page.getByLabel('What kind of feedback is this?').selectOption('usability');
    await page
      .getByLabel('Describe the issue')
      .fill('Creating a Wiki worked, but the success state could explain the next step.');
    await page.getByRole('button', { name: 'Send feedback' }).click();

    await expect(
      page.getByText('Thank you. Your report is in the beta triage queue', { exact: false }),
    ).toBeVisible();
  });

  test('links to beta feedback from the footer', async ({ page }) => {
    await page.goto('/');
    await page.getByRole('contentinfo').getByRole('link', { name: 'Beta feedback' }).click();
    await expect(page).toHaveURL(/\/feedback$/);
    await expect(page.getByRole('heading', { name: 'Tell us what needs fixing' })).toBeVisible();
  });

  test('requires sign-in before feedback is submitted', async ({ page }) => {
    await page.goto('/feedback');
    await page
      .getByLabel('Describe the issue')
      .fill('Signed-out visitors should be asked to sign in before feedback is stored.');
    await page.getByRole('button', { name: 'Send feedback' }).click();

    await expect(page.getByText('Sign in to send feedback.')).toBeVisible();
  });
});
