import { test, expect, visit, mockNetwork } from './fixtures';

test.describe('The ChordPoche playground', () => {
  test.beforeEach(async ({ page }) => {
    await mockNetwork(page);
  });

  test('shows the instrument with its 7 chord buttons', async ({ page }) => {
    await visit(page, '/playground/chordpoche');
    await expect(page.locator('h1')).toContainText('ChordPoche');
    await expect(page.locator('.key')).toHaveCount(7);
    await expect(page.locator('.key').first()).toContainText('Do');
  });

  test('is an installable PWA with its own manifest and service worker', async ({ page, request }) => {
    await visit(page, '/playground/chordpoche');
    await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', '/playground/chordpoche.webmanifest');
    const manifest = await (await request.get('/playground/chordpoche.webmanifest')).json();
    expect(manifest.start_url).toBe('/playground/chordpoche');
    expect(manifest.scope).toBe('/playground/chordpoche');
    await expect(page.getByText('Disponible hors ligne')).toBeVisible();
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(scope).toMatch(/\/playground\/chordpoche$/);
  });

  test('colours the chords with the joystick (keyboard arrows)', async ({ page }) => {
    await visit(page, '/playground/chordpoche');
    const fifth = page.locator('.key').nth(4);
    await expect(fifth).toContainText('Sol');
    await page.keyboard.press('ArrowUp'); // joystick ↑ : septièmes
    await expect(fifth).toContainText('Sol7');
    await page.keyboard.press('ArrowRight'); // ↗ : neuvièmes
    await expect(fifth).toContainText('Sol9');
    await page.keyboard.press('Space'); // retour au centre
    await expect(fifth).not.toContainText('7');
  });

  test('records looper layers aligned to the sample with the AudioWorklet', async ({ page }) => {
    await visit(page, '/playground/chordpoche');
    await expect(page.locator('.key')).toHaveCount(7);
    const result = await page.evaluate(async () => {
      const cp = (window as any).chordpoche;
      const wait = (ms: number) => new Promise((r) => setTimeout(r, ms));
      cp.initAudio();
      const ctx: AudioContext = cp.audioContext;
      await ctx.resume();
      const sr = ctx.sampleRate;
      // un clic d'un échantillon à un instant connu, dans le bus que le looper enregistre
      const click = (t: number) => {
        const b = ctx.createBuffer(1, 1, sr);
        b.getChannelData(0)[0] = 1;
        const s = ctx.createBufferSource();
        s.buffer = b;
        s.connect(cp.masterNode);
        s.start(t);
      };
      const peak = (buf: AudioBuffer) => {
        const d = buf.getChannelData(0);
        let max = 0, at = 0;
        for (let i = 0; i < d.length; i++) if (Math.abs(d[i]) > max) { max = Math.abs(d[i]); at = i; }
        return at;
      };
      await cp.recPress();
      await wait(150);
      const t1 = ctx.currentTime + 0.4;
      click(t1);
      await wait(1300);
      await cp.recPress();
      await wait(300);
      const first = cp.loopInfo;
      const err1 = peak(first.layers[0]) - Math.round((t1 - first.t0) * sr);
      await cp.recPress(); // superposition
      const t2 = ctx.currentTime + 0.35;
      click(t2);
      await wait(first.len * 1000 + 600);
      const info = cp.loopInfo, N = info.layers[0].length;
      const err2 = peak(info.layers[1]) - ((Math.round((t2 - info.t0) * sr) % N) + N) % N;
      return { kind: cp.ui.captureKind, layers: info.layers.length, err1, err2 };
    });
    expect(result).toEqual({ kind: 'worklet', layers: 2, err1: 0, err2: 0 });
  });
});
