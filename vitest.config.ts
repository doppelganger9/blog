// Unit tests: pure logic extracted from the components (src/lib), run in Node without the
// SvelteKit/mdsvex plugins so they stay fast. Rendering is covered by the Playwright e2e tests.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    include: ['src/**/*.test.{js,ts}'],
    environment: 'node',
  },
});
