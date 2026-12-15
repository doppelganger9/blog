import { test, expect, visit, mockNetwork } from './fixtures';
import { fileURLToPath } from 'node:url';

const file = (name: string) => fileURLToPath(new URL(`./files/${name}`, import.meta.url));

test.describe('The QR code scanner playground', () => {
  test.beforeEach(async ({ page }) => {
    await mockNetwork(page);
  });

  test('is an installable PWA with its own manifest and service worker', async ({ page, request }) => {
    await visit(page, '/playground/qr-scanner');
    await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', '/playground/qr-scanner.webmanifest');
    const manifest = await (await request.get('/playground/qr-scanner.webmanifest')).json();
    expect(manifest.start_url).toBe('/playground/qr-scanner');
    expect(manifest.scope).toBe('/playground/qr-scanner');
    expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toEqual(expect.arrayContaining(['192x192', '512x512']));
    await expect(page.getByText('Disponible hors ligne')).toBeVisible();
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(scope).toMatch(/\/playground\/qr-scanner$/);
  });

  test('the rest of the blog keeps the global manifest', async ({ page }) => {
    await visit(page, '/privacy-policy');
    await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', '/manifest.json');
  });

  test('works offline once visited', async ({ page, context }) => {
    await visit(page, '/playground/qr-scanner');
    await expect(page.getByText('Disponible hors ligne')).toBeVisible();
    await context.setOffline(true);
    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('h1')).toHaveText('Lecteur de QR code');
    await page.locator('input[type=file]').setInputFiles(file('qr-scanner-url.png'));
    await expect(page.locator('.result .url')).toHaveText('https://lacourt.dev/playground/qr-scanner');
  });

  test('decodes a link from an image and keeps it in the history', async ({ page }) => {
    await visit(page, '/playground/qr-scanner');
    await page.locator('input[type=file]').setInputFiles(file('qr-scanner-url.png'));
    const result = page.locator('.result');
    await expect(result.locator('.badge')).toHaveText('Lien');
    await expect(result.locator('.host')).toHaveText('lacourt.dev');
    await expect(result.getByRole('link', { name: 'Ouvrir le lien' })).toHaveAttribute('href', 'https://lacourt.dev/playground/qr-scanner');
    await expect(page.locator('.history li')).toHaveCount(1);

    await page.reload({ waitUntil: 'domcontentloaded' });
    await expect(page.locator('.history li')).toContainText('https://lacourt.dev/playground/qr-scanner');
  });

  test('finds a small, blurry QR code in a large photo', async ({ page }) => {
    await visit(page, '/playground/qr-scanner');
    await page.locator('input[type=file]').setInputFiles(file('qr-scanner-photo.jpg'));
    await expect(page.locator('.result .url')).toHaveText('https://lacourt.dev/playground/qr-scanner?photo');
  });

  test('shows the details of a Wi-Fi network', async ({ page }) => {
    await visit(page, '/playground/qr-scanner');
    await page.locator('input[type=file]').setInputFiles(file('qr-scanner-wifi.png'));
    const wifi = page.locator('.result .wifi');
    await expect(wifi).toContainText('Maison;Senlis');
    await expect(wifi).toContainText('WPA');
    await expect(wifi.locator('code')).toHaveText('s3cr3t');
  });
});
