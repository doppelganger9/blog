import { test, expect, visit, mockNetwork } from './fixtures';
import { PLAYGROUND_TOOLS, hubSections, toolTitle } from '../src/lib/playground';

// Every playground page loads without a JavaScript error and gets its title, description and
// <html lang> from the registry of src/lib/playground.ts.
test.describe('playground pages', () => {
  for (const tool of PLAYGROUND_TOOLS) {
    test(`${tool.slug} loads with its title and language`, async ({ page }) => {
      const errors: string[] = [];
      const logs: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      // TR-5: no debug logging left in the tools (accords printed 375 lines on load)
      // (except Tone.js' banner and simple-module-example, whose purpose is to log its lifecycle)
      page.on('console', (message) => {
        if (message.type() === 'log' && !message.text().includes('Tone.js')) logs.push(message.text());
      });
      await mockNetwork(page);
      await visit(page, `/playground/${tool.slug}`);
      await expect(page.locator('html')).toHaveAttribute('lang', tool.lang);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', tool.description[tool.lang]);
      if (!tool.dynamicTitle) await expect(page).toHaveTitle(toolTitle(tool));
      expect(errors).toEqual([]);
      if (tool.slug !== 'simple-module-example') expect(logs).toEqual([]);
    });
  }
});

// TR-10, TR-11, TR-14: the hub lists the tools, then the lab, and every card opens its tool.
test.describe('playground hub', () => {
  test('lists every tool in its section and opens it', async ({ page }) => {
    await mockNetwork(page);
    await visit(page, '/playground');
    await expect(page).toHaveTitle('Playground · lacourt.dev');
    await expect(page.locator('html')).toHaveAttribute('lang', 'fr');
    await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', /JWT/);
    for (const section of hubSections()) {
      const links = page.locator(`section[aria-labelledby="section-${section.id}"] li a`);
      await expect(links).toHaveCount(section.tools.length);
      await expect(links.first()).toHaveAttribute('href', `/playground/${section.tools[0].slug}`);
    }
    await expect(page.getByRole('heading', { level: 2 })).toHaveText(['Outils', 'Laboratoire']);
    await expect(page.getByText('Mettre les réunions K.-O.')).toBeVisible(); // TR-14
    await expect(page.locator('a[href="/playground/simple-module-example"]')).toHaveCount(0);
    await page.getByRole('link', { name: 'Décodeur de JWT' }).click();
    await expect(page).toHaveURL(/\/playground\/jwt$/);
    await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  });
});

test('a tool with a pun in its name explains it, folded', async ({ page }) => {
  await mockNetwork(page);
  await visit(page, '/playground/poupoulse');
  const why = page.locator('details.why');
  await expect(why.locator('p')).toBeHidden();
  await why.getByText('Pourquoi ce nom ?').click();
  await expect(why.locator('p')).toContainText('poulpe');
});

test('robots.txt lets crawlers in the polished tools only (TR-10)', async ({ request }) => {
  const robots = await (await request.get('/robots.txt')).text();
  expect(robots).toContain('Disallow: /playground/accords\n');
  expect(robots).not.toMatch(/Disallow: \/playground\/(jwt)?\n/);
});

// TR-6: no page of the playground is wider than a phone (wide drawings scroll inside their box)
test.describe('playground pages on a phone', () => {
  test.use({ viewport: { width: 390, height: 844 } });
  for (const slug of ['', ...PLAYGROUND_TOOLS.map((tool) => tool.slug)]) {
    test(`${slug || 'hub'} has no horizontal scroll at 390 px`, async ({ page }) => {
      await mockNetwork(page);
      await visit(page, `/playground/${slug}`);
      await page.waitForLoadState('load');
      await expect.poll(() => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBe(0);
    });
  }
});

// TR-2: a playground page must not leave its styles on the rest of the site after a
// client-side navigation (Svelte keeps the CSS of the pages already visited).
test.describe('playground styles stay on their page', () => {
  for (const slug of ['box-timer', 'falling-emojis', 'md']) {
    test(`leaving ${slug} restores the site's layout`, async ({ page }) => {
      await mockNetwork(page);
      await visit(page, `/playground/${slug}`);
      await page.locator('[data-cy="footer"] a[href="/privacy-policy"]').click();
      await expect(page).toHaveURL(/privacy-policy/);
      const styles = await page.evaluate(() => ({
        mainBackground: getComputedStyle(document.querySelector('main')!).backgroundColor,
        mainPadding: getComputedStyle(document.querySelector('main')!).paddingTop,
        bodyOverflow: getComputedStyle(document.body).overflow,
        bodyPadding: getComputedStyle(document.body).paddingTop,
      }));
      expect(styles.mainBackground).not.toBe('rgb(0, 0, 0)');
      expect(styles.mainPadding).not.toBe('0px');
      expect(styles.bodyOverflow).not.toBe('hidden');
    });
  }
});
