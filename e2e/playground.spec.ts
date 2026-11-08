import { test, expect, visit, mockNetwork } from './fixtures';
import { PLAYGROUND_TOOLS, toolTitle } from '../src/lib/playground';

// Every playground page loads without a JavaScript error and gets its title, description and
// <html lang> from the registry of src/lib/playground.ts.
test.describe('playground pages', () => {
  for (const tool of PLAYGROUND_TOOLS) {
    test(`${tool.slug} loads with its title and language`, async ({ page }) => {
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      await mockNetwork(page);
      await visit(page, `/playground/${tool.slug}`);
      await expect(page.locator('html')).toHaveAttribute('lang', tool.lang);
      await expect(page.locator('meta[name="description"]')).toHaveAttribute('content', tool.description[tool.lang]);
      if (!tool.dynamicTitle) await expect(page).toHaveTitle(toolTitle(tool));
      expect(errors).toEqual([]);
    });
  }
});
