import { test, expect, visit, mockNetwork } from './fixtures';

test.describe('bigeditabletext', () => {
  test.beforeEach(async ({ page }) => {
    await mockNetwork(page);
    await visit(page, '/playground/bigeditabletext');
  });

  test('shows a big text from the first paint, sized to the box (DEMO-1, DEMO-14)', async ({ page }) => {
    const input = page.getByLabel('Big text');
    await expect(input).toHaveValue('1');
    const size = await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(size).toBeGreaterThan(100);
    await input.fill('Bonjour tout le monde');
    const smaller = await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
    expect(smaller).toBeLessThan(size);
  });

  test('the card buttons fill the text, which stays editable', async ({ page }) => {
    const input = page.getByLabel('Big text');
    await expect(async () => {
      await page.getByRole('button', { name: '13', exact: true }).click();
      await expect(input).toHaveValue('13', { timeout: 1000 });
    }).toPass(); // retried until hydrated
    await expect(page).toHaveURL(/#texte=13$/);
    await input.fill('13 ?');
    await expect(input).toHaveValue('13 ?');
    await expect(page.getByRole('button', { name: /Full screen/ })).toBeVisible();
  });
});
