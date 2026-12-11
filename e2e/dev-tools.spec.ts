import { test, expect, visit, mockNetwork } from './fixtures';

// The rules are unit-tested in src/lib/urlEncoding.test.ts and base64.test.ts: here, the page wiring.
test.beforeEach(async ({ page }) => {
  await mockNetwork(page);
  await visit(page, '/playground/dev-tools');
  await expect(page.locator('#urldecodedtext')).toHaveValue(/%2F/); // hydrated: the sample is encoded
});

test('URL: encodes in the chosen mode, whole URL included (DEV-1, DEV-7)', async ({ page }) => {
  await page.locator('#urlencodedtext').fill("a b/c?d=é !");
  await expect(page.locator('#urldecodedtext')).toHaveValue('a%20b%2Fc%3Fd%3D%C3%A9%20%21');
  await page.locator('select[name="urlmode"]').selectOption('uri');
  await expect(page.locator('#urldecodedtext')).toHaveValue('a%20b/c?d=%C3%A9%20!');
  await page.locator('select[name="urlmode"]').selectOption('form');
  await expect(page.locator('#urldecodedtext')).toHaveValue('a+b%2Fc%3Fd%3D%C3%A9+%21');
  await expect(page.getByRole('link', { name: 'Spec' })).toHaveAttribute('href', /url\.spec\.whatwg\.org/);
});

test('URL: points at the invalid sequence (DEV-9)', async ({ page }) => {
  await page.locator('#urldecodedtext').fill('caf%E9');
  await expect(page.getByRole('alert')).toContainText('position 4');
  await expect(page.getByRole('alert')).toContainText('%E9');
  await page.locator('#urldecodedtext').fill('caf%C3%A9');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('#urlencodedtext')).toHaveValue('café');
});

test('Base64: UTF-8 text both ways, base64url detected (DEV-2)', async ({ page }) => {
  await page.locator('#b64encodedtext').fill('Café ☕');
  await expect(page.locator('#b64decodedtext')).toHaveValue('Q2Fmw6kg4piV');
  await page.locator('#b64decodedtext').fill('4piV_w');
  await expect(page.getByRole('alert')).toContainText('not UTF-8');
  await page.locator('#b64decodedtext').fill('Q2Fmw6kg4piV');
  await expect(page.locator('#b64encodedtext')).toHaveValue('Café ☕');
});

test('copy buttons put a field in the clipboard (DEV-4)', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.locator('#b64encodedtext').fill('Café');
  await page.getByRole('button', { name: 'Copy Base64 or base64url to decode' }).click();
  await expect(page.getByText('✓ Copied')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('Q2Fmw6k=');
});
