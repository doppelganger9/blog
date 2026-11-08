import { test, expect, visit, mockNetwork } from './fixtures';

// Random draw tool: the logic (shuffle, parsing) is unit-tested in src/lib/draw.test.ts;
// these tests check the page itself.
test.describe('au-hasard', () => {
  test.beforeEach(async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await mockNetwork(page);
    await visit(page, '/playground/au-hasard');
  });

  const names = (page) => page.locator('.people .name');

  test('adds several names at once and draws an order with all of them', async ({ page }) => {
    await page.getByLabel('Nom à ajouter').fill('Alice, Bob; Chloé');
    await page.getByRole('button', { name: 'Ajouter' }).click();
    await expect(names(page)).toHaveText(['Alice', 'Bob', 'Chloé']);

    await page.getByRole('button', { name: 'Tirer au sort !' }).click();
    await expect(page.locator('.people .rank')).toHaveText(['1.', '2.', '3.']);
    expect((await names(page).allTextContents()).sort()).toEqual(['Alice', 'Bob', 'Chloé']);
    await expect(page.locator('.people li.current')).toHaveCount(1);
  });

  test('walks through the order with the Next button', async ({ page }) => {
    await page.getByLabel('Nom à ajouter').fill('Alice, Bob');
    await page.getByRole('button', { name: 'Ajouter' }).click();
    await page.getByRole('button', { name: 'Tirer au sort !' }).click();
    await page.getByRole('button', { name: 'Suivant' }).click();
    await expect(page.locator('.people li.done')).toHaveCount(1);
    await page.getByRole('button', { name: 'Terminer' }).click();
    await expect(page.locator('.people li.done')).toHaveCount(2);
    await expect(page.getByRole('button', { name: 'Tout le monde est passé' })).toBeDisabled();
  });

  test('puts absent people last and leaves them out of the order', async ({ page }) => {
    await page.getByLabel('Nom à ajouter').fill('Alice, Bob, Chloé');
    await page.getByRole('button', { name: 'Ajouter' }).click();
    await page.locator('.people li', { hasText: 'Alice' }).getByRole('checkbox').uncheck();
    await page.getByRole('button', { name: 'Tirer au sort !' }).click();
    await expect(names(page).last()).toHaveText('Alice');
    await expect(page.locator('.people .rank')).toHaveText(['1.', '2.', '']);
  });

  test('keeps the list after a reload', async ({ page }) => {
    await page.getByLabel('Nom à ajouter').fill('Alice, Bob');
    await page.getByRole('button', { name: 'Ajouter' }).click();
    await page.reload();
    await expect(names(page)).toHaveText(['Alice', 'Bob']);
  });

  test('opens a list shared in the link', async ({ page }) => {
    await visit(page, '/playground/au-hasard#noms=Zo%C3%A9|Yann');
    await expect(names(page)).toHaveText(['Zoé', 'Yann']);
  });
});
