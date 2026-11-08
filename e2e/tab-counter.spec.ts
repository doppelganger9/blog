import { test, expect, visit, mockNetwork } from './fixtures';

// Tab counter: the elapsed time in the title of the tab. Time is faked with page.clock.
test.describe('tab-counter', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
    await mockNetwork(page);
    await visit(page, '/playground/tab-counter');
    await page.getByRole('button', { name: /redémarrer/ }).click();
  });

  test('keeps counting after 30 minutes (TAB-1) and shows the hours', async ({ page }) => {
    await page.clock.runFor('31:05');
    await expect(page.locator('.elapsed')).toHaveText('31:05');
    await expect(page).toHaveTitle(/^31:05/);
    await page.clock.runFor('30:00');
    await expect(page.locator('.elapsed')).toHaveText('1:01:05');
  });

  test('warns in the title once the target duration is over (TAB-4)', async ({ page }) => {
    await page.getByLabel('Durée cible').selectOption('15');
    await page.clock.runFor('14:59');
    await expect(page).toHaveTitle(/^14:59/);
    await page.clock.runFor('00:02');
    await expect(page).toHaveTitle(/^⚠ 15:01/);
    await expect(page.locator('.elapsed')).toHaveClass(/over/);
  });

  test('pauses and resumes without counting the pause', async ({ page }) => {
    await page.clock.runFor('01:00');
    await page.getByRole('button', { name: /arrêter/ }).click();
    await page.clock.runFor('10:00');
    await page.getByRole('button', { name: /continuer/ }).click();
    await page.clock.runFor('00:30');
    await expect(page.locator('.elapsed')).toHaveText('01:30');
  });
});
