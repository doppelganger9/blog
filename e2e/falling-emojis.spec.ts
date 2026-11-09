import { test, expect, visit, mockNetwork } from './fixtures';

// Falling emojis: the fragment of the URL is parsed by src/lib/fallingEmojis.ts (unit-tested).
test.describe('falling-emojis', () => {
  test.beforeEach(async ({ page }) => mockNetwork(page));

  test('rains the emojis given in the link (DEMO-26)', async ({ page }) => {
    await visit(page, '/playground/falling-emojis#emojis=🌸👍🏽&count=12&speed=2');
    const drops = page.locator('.sky span');
    await expect(drops).toHaveCount(12);
    expect(new Set(await drops.allTextContents())).toEqual(new Set(['🌸', '👍🏽']));
  });

  test('changes the rain from the form and puts it in the link', async ({ page }) => {
    await visit(page, '/playground/falling-emojis');
    // the prerendered page already shows the 50 drops: retry until the form is hydrated
    await expect(async () => {
      await page.getByLabel('Emojis').fill('🎂🎁');
      await page.getByRole('button', { name: 'Faire pleuvoir' }).click();
      await expect(page).toHaveURL(/#%F0%9F%8E%82%F0%9F%8E%81$/, { timeout: 1000 });
    }).toPass();
    expect(new Set(await page.locator('.sky span').allTextContents())).toEqual(new Set(['🎂', '🎁']));
  });
});
