import { expect, test } from '@playwright/test';

test.describe('keyboard accessibility', () => {
  test('skip link focuses the main content', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');

    const skip = page.getByRole('link', { name: /skip to content/i });
    await expect(skip).toBeFocused();

    await page.keyboard.press('Enter');
    await expect(page.locator('#main-content')).toBeFocused();
  });

  test('command palette opens from the keyboard, navigates and closes with Escape', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'desktop-chromium', 'palette trigger is desktop-only');
    await page.goto('/', { waitUntil: 'networkidle' });
    await page.keyboard.press('Control+k');

    const dialog = page.getByRole('dialog');
    await expect(dialog).toBeVisible();

    const input = page.getByRole('combobox');
    await expect(input).toBeFocused();
    const initialActive = await input.getAttribute('aria-activedescendant');

    await page.keyboard.press('ArrowDown');
    await expect(input).not.toHaveAttribute('aria-activedescendant', initialActive ?? '');

    await page.keyboard.press('Escape');
    await expect(dialog).toBeHidden();
  });

  test('command palette shortcut is inert where the trigger is hidden', async ({
    page,
  }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chromium', 'desktop trigger is visible elsewhere');
    await page.goto('/', { waitUntil: 'networkidle' });

    await page.keyboard.press('Control+k');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });

  test('mobile menu opens from the keyboard and closes with Escape', async ({ page }, testInfo) => {
    test.skip(testInfo.project.name !== 'mobile-chromium', 'hamburger menu only renders on mobile');
    await page.goto('/', { waitUntil: 'networkidle' });

    const trigger = page.locator('button[aria-controls="mobile-menu"]');
    await trigger.focus();
    await page.keyboard.press('Enter');
    await expect(trigger).toHaveAttribute('aria-expanded', 'true');
    await expect(page.locator('#mobile-menu')).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(page.locator('#mobile-menu')).toBeHidden();
    await expect(trigger).toBeFocused();
  });
});
