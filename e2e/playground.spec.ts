import { test, expect, visit, mockNetwork } from './fixtures';
import { PLAYGROUND_TOOLS, toolTitle } from '../src/lib/playground';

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
