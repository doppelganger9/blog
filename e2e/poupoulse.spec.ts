import { test, expect, visit, mockNetwork } from './fixtures';

// Progressive metronome: the beat logic is unit-tested in src/lib/metronome.test.ts; here the
// page, with a faked clock and the sounds recorded instead of played.
test.describe('poupoulse', () => {
  test.beforeEach(async ({ page }) => {
    await page.clock.install();
    await page.addInitScript(() => {
      (window as any).__sounds = [];
      (window as any).Audio = function (src: string) {
        (window as any).__sounds.push({ src, at: performance.now() });
        return { play: () => Promise.resolve() };
      };
    });
    await mockNetwork(page);
    await visit(page, '/playground/poupoulse');
  });

  const sounds = (page) => page.evaluate(() => (window as any).__sounds as { src: string; at: number }[]);
  const bpmField = (page) => page.getByLabel('BPM', { exact: true });

  test('applies a tempo change while running (POU-1)', async ({ page }) => {
    await bpmField(page).fill('120');
    await page.getByRole('button', { name: 'Start' }).click();
    await page.clock.runFor(1100);
    await bpmField(page).fill('240');
    await page.clock.runFor(1100);
    const times = (await sounds(page)).map((s) => s.at);
    const lastGaps = times.slice(-3).map((t, i, a) => (i ? t - a[i - 1] : 0)).slice(1);
    expect(lastGaps).toEqual([250, 250]);
  });

  test('accents the first beat of each measure (POU-3)', async ({ page }) => {
    await bpmField(page).fill('60');
    await page.getByRole('button', { name: 'Start' }).click();
    await page.clock.runFor(7500);
    const kinds = (await sounds(page)).map((s) => (s.src.includes('tap') ? 'A' : '.'));
    // the clock still flows in real time between the steps: a ninth beat may have started
    expect(kinds.join('')).toMatch(/^A\.\.\.A\.\.\.(A)?$/);
  });

  test('speeds up every N measures and resets to the starting tempo (POU-5)', async ({ page }) => {
    await bpmField(page).fill('60');
    await page.getByLabel('Accélération (BPM)').fill('10');
    await page.getByLabel(/toutes les/).fill('1');
    await page.getByRole('button', { name: 'Start' }).click();
    await page.clock.runFor(3900); // 4 beats at 60 BPM: one measure
    await expect(page.getByRole('heading', { level: 1 })).toContainText('70 BPM');
    await page.getByRole('button', { name: 'Reset BPM (60)' }).click();
    await expect(page.getByRole('heading', { level: 1 })).toContainText('60 BPM');
  });
});
