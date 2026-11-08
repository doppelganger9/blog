// Unit tests: pure logic extracted from the components (src/lib), run in Node without the
// SvelteKit/mdsvex plugins so they stay fast. Rendering is covered by the Playwright e2e tests.
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // tsconfig.json extends `$app/tsconfig`, which only the SvelteKit plugin resolves
  // @ts-expect-error `tsconfig: false` is accepted by Vite at runtime but missing from its types
  oxc: { tsconfig: false },
  test: {
    include: ['src/**/*.test.{js,ts}'],
    environment: 'node',
  },
});
