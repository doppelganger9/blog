import { test, expect, visit, mockNetwork } from './fixtures';
import type { Page } from '@playwright/test';

// TR-3: the timers' AudioContext is unlocked by the click on Start (a context made on page load
// stays "suspended", hence silent, under Chrome and Safari). TR-4: leaving the page stops the
// timer loop, its sounds and its speech. The Web Audio API and speech synthesis are faked.
async function fakeAudio(page: Page) {
  await page.addInitScript(() => {
    const audio = { created: 0, resumed: 0, closed: 0, played: 0, spoken: [] as string[] };
    (window as any).__audio = audio;
    class FakeAudioContext {
      state = 'suspended';
      destination = {};
      constructor() { audio.created++; }
      resume() { audio.resumed++; this.state = 'running'; return Promise.resolve(); }
      close() { audio.closed++; this.state = 'closed'; return Promise.resolve(); }
      decodeAudioData() { return Promise.resolve({}); }
      createBufferSource() {
        const context = this;
        return { buffer: null, connect() {}, start() { if (context.state === 'running') audio.played++; } };
      }
    }
    (window as any).AudioContext = FakeAudioContext;
    Object.defineProperty(window, 'speechSynthesis', {
      value: {
        getVoices: () => [],
        speak: (utterance: SpeechSynthesisUtterance) => { audio.spoken.push(utterance.text); setTimeout(() => utterance.onend?.({} as any), 10); },
        cancel() {},
        addEventListener() {},
      },
    });
  });
}

const audioState = (page: Page) => page.evaluate(() => ({ ...(window as any).__audio }));

async function leave(page: Page) {
  await page.locator('[data-cy="footer"] a[href="/privacy-policy"]').click();
  await expect(page).toHaveURL(/privacy-policy/);
}

test.beforeEach(async ({ page }) => {
  await mockNetwork(page);
  await fakeAudio(page);
  await page.clock.install();
});

test('time-boxing: the gongs are heard at the start and at the end', async ({ page }) => {
  await visit(page, '/playground/time-boxing');
  await page.getByRole('button', { name: 'Start the time-box!' }).click();
  await page.clock.runFor(1000);
  await expect.poll(() => audioState(page)).toMatchObject({ resumed: 1, played: 1, spoken: ['starting time box!'] });
  await page.clock.runFor(6000);
  await expect.poll(() => audioState(page)).toMatchObject({ played: 2, spoken: ['starting time box!', 'time box ended!'] });
});

test('time-boxing: leaving the page silences the time-box', async ({ page }) => {
  await visit(page, '/playground/time-boxing');
  await page.getByRole('button', { name: 'Start the time-box!' }).click();
  await page.clock.runFor(2000);
  await expect.poll(() => audioState(page)).toMatchObject({ played: 1 });
  await leave(page);
  await page.clock.runFor(10_000);
  expect(await audioState(page)).toMatchObject({ played: 1, closed: 1, spoken: ['starting time box!'] });
});

test('box-timer: START unlocks the sounds, leaving the page stops them', async ({ page }) => {
  await visit(page, '/playground/box-timer');
  await page.getByRole('button', { name: 'START' }).click();
  await page.clock.runFor(8000); // the 10 s preparation ends with a warning then taps
  await expect.poll(() => audioState(page)).toMatchObject({ resumed: 1 });
  await expect.poll(async () => (await audioState(page)).played).toBeGreaterThan(1);
  await leave(page); // the clock still flows: count the sounds once the page is left
  const before = (await audioState(page)).played;
  await page.clock.runFor(60_000);
  expect(await audioState(page)).toMatchObject({ played: before, closed: 1 });
});
