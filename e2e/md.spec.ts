import { test, expect, visit, mockNetwork } from './fixtures';

// Markdown editor: the Markdown rules are unit-tested in src/lib/markdown.test.ts.
test.describe('md', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://www.plantuml.com/**', (route) => route.fulfill({ contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg"/>' }));
    await mockNetwork(page);
    await visit(page, '/playground/md');
    // the prerendered page says "Chargement en cours" until the stored text is loaded
    await expect(editor(page)).not.toHaveValue(/Chargement en cours/);
  });

  function editor(page) { return page.getByPlaceholder('Écrivez votre Markdown ici...'); }
  const preview = (page) => page.locator('.preview-content');

  test('keeps the heading anchors while typing, so internal links work (MD-1, MD-2)', async ({ page }) => {
    await expect(preview(page).locator('h2#diagramme-de-classe')).toBeVisible();
    await editor(page).press('End');
    await editor(page).pressSequentially(' x');
    await expect(preview(page).locator('h2#diagramme-de-classe')).toHaveCount(1);
    await preview(page).getByRole('link', { name: 'lien vers Diagramme de Classe' }).click();
    await expect(page).toHaveURL(/#diagramme-de-classe$/);
  });

  test('shows code as code instead of running its HTML (MD-3)', async ({ page }) => {
    await editor(page).fill('```html\n<b id="inj">bold?</b>\n```');
    await expect(preview(page).locator('pre code')).toHaveText('<b id="inj">bold?</b>');
    await expect(page.locator('#inj')).toHaveCount(0);
  });

  test('draws emojis at the size of the text (MD-5)', async ({ page }) => {
    await editor(page).fill('Un poulet 🐓 ici');
    const emoji = preview(page).locator('img.emoji');
    await expect(emoji).toHaveCount(1);
    const box = await emoji.boundingBox();
    expect(box!.height).toBeLessThan(30);
  });

  test('warns that PlantUML diagrams are drawn by plantuml.com (MD-17)', async ({ page }) => {
    await editor(page).fill('```plantuml\n@startuml\nA -> B\n@enduml\n```');
    await expect(preview(page).locator('figure.plantuml img')).toHaveAttribute('title', /plantuml\.com/);
    await expect(preview(page).locator('figure.plantuml figcaption')).toHaveText('Dessiné par plantuml.com');
  });

  test('keeps the text in the browser', async ({ page }) => {
    await editor(page).fill('# Mes notes');
    await expect(page.locator('.preview-content h1')).toHaveText('Mes notes');
    await page.reload();
    await expect(editor(page)).toHaveValue('# Mes notes');
  });
});

test('links the specifications of the syntax (TR-13)', async ({ page }) => {
  await mockNetwork(page);
  await visit(page, '/playground/md');
  await expect(page.locator('.preview-content a[href="https://spec.commonmark.org/"]')).toBeVisible();
  await expect(page.locator('.preview-content a[href="https://github.github.com/gfm/"]')).toBeVisible();
});
