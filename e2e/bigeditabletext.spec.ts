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

  test('shows a planning poker card face down, revealed by a double-tap (DEMO-12, DEMO-13)', async ({ page }) => {
    await page.getByRole('button', { name: '13', exact: true }).click();
    const faceDown = page.getByRole('button', { name: /Reveal the card/ });
    await expect(faceDown).toHaveText('?');
    await faceDown.click(); // a single tap does not reveal
    await expect(faceDown).toBeVisible();
    await faceDown.dblclick();
    await expect(page.getByLabel('Big text')).toHaveValue('13');
    await expect(page).toHaveURL(/#texte=13$/);
  });
});
