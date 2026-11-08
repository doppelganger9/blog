import { test, expect, visit, mockNetwork } from './fixtures';
import { readFile } from 'node:fs/promises';

// QR code generator: the <qr-code> web component is served from static/vendor (QR-3).
test.describe('qr-code', () => {
  test.beforeEach(async ({ page }) => {
    await page.route('https://doppelganger9.github.io/**', (route) => route.abort()); // must not be needed
    await mockNetwork(page);
    await visit(page, '/playground/qr-code');
  });

  test('draws the QR code without loading anything from another site', async ({ page }) => {
    await page.getByLabel('Contents').fill('https://example.com/école');
    await expect(page.locator('qr-code').locator('svg')).toBeVisible();
  });

  test('downloads the QR code as SVG and as PNG (QR-2)', async ({ page }) => {
    await expect(page.locator('qr-code').locator('svg')).toBeVisible();
    const [svg] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download SVG' }).click()]);
    expect(svg.suggestedFilename()).toBe('qr-code.svg');
    expect(await readFile(await svg.path(), 'utf8')).toMatch(/^<svg[^>]*xmlns="http:\/\/www\.w3\.org\/2000\/svg"/);

    await page.getByLabel('PNG size').selectOption('512');
    const [png] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'Download PNG' }).click()]);
    expect(png.suggestedFilename()).toBe('qr-code-512.png');
    const bytes = await readFile(await png.path());
    expect(bytes.subarray(1, 4).toString()).toBe('PNG');
    expect(bytes.readUInt32BE(16)).toBe(512); // width in the IHDR chunk
  });
});
