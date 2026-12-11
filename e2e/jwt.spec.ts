import { test, expect, visit, mockNetwork } from './fixtures';

// JWT decoder: decoding rules are unit-tested in src/lib/jwt.test.ts; these tests check the page.
const SAMPLE = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJzdWIiOiIxMjM0NTY3ODkwIiwibmFtZSI6IkpvaG4gRG9lIiwiaWF0IjoxNTE2MjM5MDIyfQ.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c';
const b64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString('base64url');

test.describe('jwt', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-11-08T12:00:00Z'));
    await mockNetwork(page);
    await visit(page, '/playground/jwt');
    // hydrated once clearing the token clears the decoded header (the prerendered page shows the sample)
    await expect(async () => {
      await page.getByRole('button', { name: 'Clear' }).click();
      await expect(page.getByLabel('Header')).toHaveValue('', { timeout: 500 });
    }).toPass();
    await page.getByLabel('Token', { exact: true }).fill(SAMPLE);
  });

  test('decodes a real-life token with base64url characters and accents (JWT-1, JWT-3)', async ({ page }) => {
    const token = `${b64url({ alg: 'RS256', typ: 'JWT' })}.${b64url({ name: 'Jérôme ~~~???', exp: 1893456000 })}.sig`;
    await page.getByLabel('Token', { exact: true }).fill(`Authorization: Bearer ${token}`);
    await expect(page.getByLabel('Payload')).toHaveValue(/"name": "Jérôme ~~~\?\?\?"/);
    await expect(page.getByRole('alert')).toHaveCount(0);
  });

  test('rebuilds a valid base64url token when the payload is edited (JWT-2)', async ({ page }) => {
    await page.getByLabel('Payload').fill('{"a":"b>?"}');
    await expect(page.getByLabel('Token', { exact: true })).toHaveValue('eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhIjoiYj4_In0.SflKxwRJSMeKKF2QT4fwpMeJf36POk6yJV_adQssw5c');
  });

  test('shows the dates of the claims and flags an expired token (JWT-4)', async ({ page }) => {
    const iat = Date.parse('2026-11-08T10:00:00Z') / 1000;
    const exp = Date.parse('2026-11-08T11:00:00Z') / 1000;
    await page.getByLabel('Token', { exact: true }).fill(`${b64url({ alg: 'HS256' })}.${b64url({ iat, exp })}.sig`);
    const dates = page.locator('table.dates');
    await expect(dates.locator('tr', { hasText: 'Issued at' })).toContainText('2 h ago');
    await expect(dates.locator('tr', { hasText: 'Expires' })).toContainText('1 h ago');
    await expect(dates.locator('tr', { hasText: 'Expires' })).toContainText('expired');
  });

  test('explains what is wrong with a broken token', async ({ page }) => {
    await page.getByLabel('Token', { exact: true }).fill('not.a.jwt');
    await expect(page.getByRole('alert').first()).toContainText('header');
  });

  test('stays usable on a phone (JWT-6)', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow).toBeLessThanOrEqual(1);
  });
});
