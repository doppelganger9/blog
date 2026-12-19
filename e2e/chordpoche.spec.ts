import { test, expect, visit, mockNetwork } from './fixtures';

test.describe('The ChordPoche playground', () => {
  test.beforeEach(async ({ page }) => {
    await mockNetwork(page);
  });

  test('embeds the instrument in the playground page', async ({ page }) => {
    await visit(page, '/playground/chordpoche');
    await expect(page.locator('h1')).toContainText('ChordPoche');
    const frame = page.locator('iframe[title="ChordPoche"]');
    await expect(frame).toHaveAttribute('src', '/chordpoche/index.html');
    await expect(page.frameLocator('iframe[title="ChordPoche"]').locator('.key')).toHaveCount(7);
  });

  test('serves the standalone PWA with its manifest, service worker and audio worklet', async ({ page, request }) => {
    await visit(page, '/chordpoche/index.html');
    await expect(page.locator('.key')).toHaveCount(7);
    await expect(page.locator('.key').first()).toContainText('I');
    await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', 'manifest.webmanifest');
    const manifest = await (await request.get('/chordpoche/manifest.webmanifest')).json();
    expect(manifest.short_name).toBe('ChordPoche');
    expect((await request.get('/chordpoche/sw.js')).status()).toBe(200);
    expect((await request.get('/chordpoche/capture-worklet.js')).status()).toBe(200);
  });

  test('plays chords coloured by the joystick', async ({ page }) => {
    await visit(page, '/chordpoche/index.html');
    const fifth = page.locator('.key').nth(4);
    await expect(fifth).toContainText(/Sol|G/);
    await page.keyboard.press('ArrowUp'); // joystick ↑ : septièmes
    await expect(fifth).toContainText(/Sol7|G7/);
    await page.keyboard.press('Space'); // retour au centre
    await expect(fifth).not.toContainText('7');
  });
});
