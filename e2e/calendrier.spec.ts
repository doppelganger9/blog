import { test, expect, visit, mockNetwork } from './fixtures';

const HOLIDAYS_API = 'https://calendrier.api.gouv.fr/jours-feries/**';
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
    await page.route(HOLIDAYS_API, (route) => {
      const zone = new URL(route.request().url()).pathname.split('/')[2];
      route.fulfill({
        json: {
          '2026-11-11': '11 novembre',
          '2026-12-25': 'Jour de Noël',
          ...(zone === 'alsace-moselle' ? { '2026-12-26': 'Deuxième jour de Noël' } : {}),
        },
      });
    });
    await visit(page, '/playground/calendrier');
    // Les jours fériés ne s'affichent qu'une fois la page hydratée (et le localStorage lu).
    await expect(page.locator('[data-day="2026-12-25"]')).toContainText('Jour de Noël');
  });

  test('shows the working days, public holidays and school holidays of the month', async ({ page }) => {
    await expect(page.locator('h2')).toContainText('décembre 2026');
    await expect(page.locator('[data-day="2026-12-25"]')).toContainText('Jour de Noël');
    await expect(page.locator('[data-day="2026-12-25"]')).toBeDisabled();
    await expect(page.locator('.stats div').first()).toContainText('22');
    await expect(page.locator('[data-day="2026-12-21"]')).toHaveClass(/school/);
    await expect(page.locator('[data-day="2026-12-18"]')).not.toHaveClass(/school/);
    await expect(page.locator('.legend')).toContainText('Vacances de Noël');
  });

  test('takes the public holidays of the chosen department', async ({ page }) => {
    await page.locator('.place select').selectOption('67');
    await expect(page.locator('.place')).toContainText('Vacances zone B');
    await expect(page.locator('[data-day="2026-12-25"]')).toContainText('Jour de Noël');
    await expect(page.locator('[data-day="2026-12-26"]')).toContainText('Deuxième jour de Noël');
    await expect(page.locator('.src')).toContainText('Alsace-Moselle');
  });

  test('warns when the public holidays API fails', async ({ page }) => {
    await page.unroute(HOLIDAYS_API);
    await page.route(HOLIDAYS_API, (route) => route.fulfill({ status: 500 }));
    await page.locator('.place select').selectOption('971');
    await expect(page.locator('.warn')).toContainText('Jours fériés indisponibles');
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
    await page.goto('/playground/calendrier#m=2026-12&d=as&n=Ada&z=75');
    await expect(page.locator('.banner')).toContainText('Ada');
    await expect(page.locator('[data-day="2026-12-02"]')).toHaveClass(/site/);
    await expect(page.locator('.tools')).toHaveCount(0);
  });

  test('counts half days and shares them by link', async ({ page }) => {
    await page.getByRole('radio', { name: 'Matin' }).click();
    await page.getByRole('radio', { name: 'Absent' }).click();
    await page.locator('[data-day="2026-12-01"]').click();
    await page.getByRole('radio', { name: 'Après-midi' }).click();
    await page.getByRole('radio', { name: 'Sur site' }).click();
    await page.locator('[data-day="2026-12-01"]').click();
    await expect(page.locator('[data-day="2026-12-01"]')).toHaveClass(/split/);
    await expect(page.locator('[data-day="2026-12-01"]')).toContainText('Abs. / Site');
    await expect(page.locator('.stats .off')).toContainText('0,5');
    await expect(page.locator('.stats .worked')).toContainText('21,5');

    await page.goto('/playground/calendrier#m=2026-12&d=(.a)t(st)&z=75');
    await expect(page.locator('[data-day="2026-12-01"]')).toContainText('— / Abs.');
    await expect(page.locator('[data-day="2026-12-02"]')).toHaveClass(/remote/);
    await expect(page.locator('.stats .site')).toContainText('0,5');
    await expect(page.locator('.stats .remote')).toContainText('1,5');
  });
});
