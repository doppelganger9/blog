import { test, expect, visit, mockNetwork } from './fixtures';

const API = 'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records**';

test.describe('The presence calendar playground', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.setFixedTime(new Date('2026-12-09T10:00:00'));
    await mockNetwork(page);
    await page.route(API, (route) =>
      route.fulfill({
        json: {
          results: [
            { zones: 'Zone C', description: 'Vacances de Noël', start_date: '2026-12-18T23:00:00+00:00', end_date: '2027-01-03T23:00:00+00:00' },
            { zones: 'Zone C', description: 'Vacances de Noël', start_date: '2026-12-18T23:00:00+00:00', end_date: '2027-01-03T23:00:00+00:00' },
          ],
        },
      }),
    );
    await visit(page, '/playground/calendrier');
  });

  test('shows the working days, public holidays and school holidays of the month', async ({ page }) => {
    await expect(page.locator('h2')).toContainText('décembre 2026');
    await expect(page.locator('[data-day="2026-12-25"]')).toContainText('Noël');
    await expect(page.locator('[data-day="2026-12-25"]')).toBeDisabled();
    await expect(page.locator('.stats div').first()).toContainText('22');
    await expect(page.locator('[data-day="2026-12-21"]')).toHaveClass(/school/);
    await expect(page.locator('[data-day="2026-12-18"]')).not.toHaveClass(/school/);
    await expect(page.locator('.legend')).toContainText('Vacances de Noël');
  });

  test('marks days, keeps them in localStorage and shares them by link', async ({ page }) => {
    await page.getByRole('radio', { name: 'Absent' }).click();
    await page.locator('[data-day="2026-12-01"]').click();
    await page.getByRole('radio', { name: 'Sur site' }).click();
    await page.locator('[data-day="2026-12-02"]').click();
    await expect(page.locator('.stats .worked')).toContainText('21');
    await expect(page.locator('.stats .off')).toContainText('1');

    await page.reload();
    await expect(page.locator('[data-day="2026-12-01"]')).toHaveClass(/off/);

    await page.locator('.share input').fill('Ada');
    await page.goto('/playground/calendrier#m=2026-12&d=as&n=Ada&z=C');
    await expect(page.locator('.banner')).toContainText('Ada');
    await expect(page.locator('[data-day="2026-12-02"]')).toHaveClass(/site/);
    await expect(page.locator('.tools')).toHaveCount(0);
  });
});
