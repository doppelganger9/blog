import { test, expect, visit, mockNetwork } from './fixtures';
import type { Page } from '@playwright/test';

// L'audio démarre au premier geste de l'utilisateur : les tests jouent toujours une vraie touche
// (clavier ou souris) avant de parler au moteur, comme en CI où l'autoplay est bloqué.

/** Ouvre la page et attend l'hydratation (le composant expose alors son moteur en `window.chordpoche`). */
async function open(page: Page) {
  await visit(page, '/playground/chordpoche');
  await page.waitForFunction(() => 'chordpoche' in window);
}
const screen = (page: Page) => page.locator('canvas[aria-label^="Écran"]');
const keys = (page: Page) => page.locator('.key');
const wait = (page: Page, ms: number) => page.waitForTimeout(ms);
const tap = async (page: Page, code: string, ms = 60) => {
  await page.keyboard.down(code);
  await wait(page, ms);
  await page.keyboard.up(code);
};
const select = (page: Page, label: string) => page.getByLabel(label, { exact: true });

/** Micro et Web MIDI simulés : un oscillateur en guise de voix, un synthé et un clavier MIDI fictifs. */
async function fakeDevices(page: Page) {
  await page.addInitScript(() => {
    const w = window as any;
    w.__midiSent = [];
    const output = { id: 'out1', name: 'Synthé fictif', send: (d: number[]) => w.__midiSent.push([...d]) };
    w.__midiIn = { id: 'in1', name: 'Clavier fictif', onmidimessage: null };
    (navigator as any).requestMIDIAccess = async () => ({
      outputs: new Map([['out1', output]]),
      inputs: new Map([['in1', w.__midiIn]]),
      onstatechange: null,
    });
    navigator.mediaDevices.getUserMedia = async () => {
      const ctx = new AudioContext();
      await ctx.resume();
      const osc = ctx.createOscillator(), dest = ctx.createMediaStreamDestination();
      osc.frequency.value = 220;
      osc.connect(dest);
      osc.start();
      return dest.stream;
    };
  });
}

/** WAV mono 16 bits : une demi-seconde de la 440 Hz, pour le sampler. */
function sineWav(seconds = 0.5, rate = 22050) {
  const n = Math.round(seconds * rate), buf = Buffer.alloc(44 + n * 2);
  buf.write('RIFF', 0); buf.writeUInt32LE(36 + n * 2, 4); buf.write('WAVE', 8);
  buf.write('fmt ', 12); buf.writeUInt32LE(16, 16); buf.writeUInt16LE(1, 20); buf.writeUInt16LE(1, 22);
  buf.writeUInt32LE(rate, 24); buf.writeUInt32LE(rate * 2, 28); buf.writeUInt16LE(2, 32); buf.writeUInt16LE(16, 34);
  buf.write('data', 36); buf.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i++) buf.writeInt16LE(Math.round(Math.sin((2 * Math.PI * 440 * i) / rate) * 20000), 44 + i * 2);
  return buf;
}

test.describe('The ChordPoche playground', () => {
  test.beforeEach(async ({ page }) => {
    await mockNetwork(page);
  });

  test('shows the instrument with its 7 chord buttons', async ({ page }) => {
    await open(page);
    await expect(page.locator('h1')).toContainText('ChordPoche');
    await expect(keys(page)).toHaveCount(7);
    await expect(keys(page).first()).toContainText('Do');
    await expect(screen(page)).toHaveAttribute('aria-label', 'Écran : Do');
  });

  test('is an installable PWA with its own manifest and service worker', async ({ page, request }) => {
    await open(page);
    await expect(page.locator('link[rel=manifest]')).toHaveAttribute('href', '/playground/chordpoche.webmanifest');
    const manifest = await (await request.get('/playground/chordpoche.webmanifest')).json();
    expect(manifest.start_url).toBe('/playground/chordpoche');
    expect(manifest.scope).toBe('/playground/chordpoche');
    await expect(page.getByText('Disponible hors ligne')).toBeVisible();
    const scope = await page.evaluate(async () => (await navigator.serviceWorker.ready).scope);
    expect(scope).toMatch(/\/playground\/chordpoche$/);
  });

  test('colours the chords with the joystick, from the keyboard and the mouse', async ({ page }) => {
    await open(page);
    const fifth = keys(page).nth(4);
    await expect(fifth).toContainText('Sol');
    await page.keyboard.press('ArrowUp'); // ↑ : septièmes
    await expect(fifth).toContainText('Sol7');
    await page.keyboard.press('ArrowRight'); // ↗ : neuvièmes
    await expect(fifth).toContainText('Sol9');
    await page.keyboard.press('ArrowUp'); // second appui : l'axe revient → droite seule (sus4)
    await expect(fifth).toContainText('Solsus4');
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('ArrowLeft');
    await page.keyboard.press('ArrowLeft'); // ↓ seul : majeur ⇄ mineur
    await expect(fifth).toContainText('Solm');
    await page.keyboard.press('Space'); // retour au centre
    await expect(fifth).not.toContainText('m');

    // à la souris : on tire vers la gauche, le joystick reste en place ; un appui sans glisser le recentre
    const box = (await page.getByRole('slider', { name: /Joystick/ }).boundingBox())!;
    const cx = box.x + box.width / 2, cy = box.y + box.height / 2;
    await page.mouse.move(cx, cy);
    await page.mouse.down();
    await page.mouse.move(cx - box.width * 0.4, cy, { steps: 4 });
    await page.mouse.up();
    await expect(keys(page).first()).toContainText('Dosus2');
    await page.mouse.move(cx - box.width * 0.2, cy - box.width * 0.2, { steps: 2 });
    await page.mouse.down();
    await page.mouse.move(cx - box.width * 0.25, cy - box.width * 0.25, { steps: 2 });
    await page.mouse.up(); // ↖ : onzièmes
    await expect(keys(page).first()).toContainText('Domaj11');
    await page.mouse.click(cx, cy);
    await expect(keys(page).first()).toHaveText(/^IDo$/);
  });

  test('names every chord of every scale and joystick position', async ({ page }) => {
    await open(page);
    const names = await page.evaluate(() => {
      const cp = (window as any).chordpoche;
      const out: Record<string, string[]> = {};
      for (const notation of ['en', 'fr']) {
        cp.settings.notation = notation;
        for (let scale = 0; scale < 10; scale++) {
          cp.settings.scale = scale;
          for (const joy of ['C', 'N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']) {
            cp.ui.joy = joy;
            out[`${notation}/${scale}/${joy}`] = cp.keyLabels.map((k: { sub: string }) => k.sub);
          }
        }
      }
      return out;
    });
    expect(Object.values(names).flat().every((n) => n.length > 0)).toBe(true);
    expect(names['en/0/C']).toEqual(['C', 'Dm', 'Em', 'F', 'G', 'Am', 'Bdim']);
    expect(names['en/0/N']).toEqual(['Cmaj7', 'Dm7', 'Em7', 'Fmaj7', 'G7', 'Am7', 'Bm7♭5']);
    expect(names['en/0/S']).toEqual(['Cm', 'D', 'E', 'Fm', 'Gm', 'A', 'B']);
    expect(names['en/2/N'][0]).toBe('Cm(maj7)'); // mineur harmonique
    expect(names['en/2/N'][2]).toBe('E♭+maj7');
    expect(names['en/2/N'][6]).toBe('Bdim7');
    expect(names['fr/6/NW'][0]).toBe('Domaj7♯11'); // lydien
  });

  test('voices chords with every inversion and bass setting', async ({ page }) => {
    await open(page);
    await tap(page, 'Digit1');
    for (const inversion of ['auto', '0', '1', '2', '3']) {
      await select(page, 'Renversement').selectOption(inversion);
      for (const bass of ['none', 'root1', 'root2', 'fifth']) {
        await select(page, 'Basse').selectOption(bass);
        await tap(page, 'Digit2', 20);
      }
    }
    await select(page, 'Octave').selectOption('2');
    await select(page, 'Tonalité').selectOption('11'); // si : la tonique redescend d'une octave
    await tap(page, 'Digit5', 20);
    await expect(screen(page)).toHaveAttribute('aria-label', 'Écran : Fa♯');
  });

  test('plays in every mode', async ({ page }) => {
    await open(page);
    await tap(page, 'Digit1');
    const mode = select(page, 'Mode');

    await mode.selectOption({ label: '2. Strum' });
    await tap(page, 'Digit2');
    await tap(page, 'Digit2'); // le strum alterne montant / descendant
    await expect(screen(page)).toHaveAttribute('aria-label', 'Écran : Rém');

    await mode.selectOption({ label: '3. Arpège' });
    for (const motif of ['up', 'down', 'updown', 'random', 'pinky']) {
      await select(page, 'Arpège : motif').selectOption(motif);
      await page.keyboard.down('Digit4');
      await page.keyboard.down('Digit5'); // deux accords tenus : l'arpège suit le dernier, puis revient au premier
      await wait(page, 180);
      await page.keyboard.up('Digit5');
      await page.keyboard.press('ArrowUp'); // changement d'accord pendant l'arpège
      await wait(page, 120);
      await page.keyboard.up('Digit4');
      await page.keyboard.press('Space');
    }
    await select(page, 'Arpège : octaves').selectOption('3');
    await select(page, 'Arpège : vitesse').selectOption('Doubles croches');
    await tap(page, 'Digit1', 200);

    await mode.selectOption({ label: '4. Répét.' });
    const rythme = select(page, 'Répétition : rythme');
    for (const r of ['Croches', 'Doubles', 'Galop']) {
      await rythme.selectOption(r);
      await page.keyboard.down('Digit6');
      await page.keyboard.down('Digit3');
      await wait(page, 200);
      await page.keyboard.up('Digit3');
      await page.keyboard.up('Digit6');
    }

    await mode.selectOption({ label: '5. Mélodie' });
    await expect(keys(page).nth(2)).toContainText('Mi');
    await tap(page, 'Digit3');
    await expect(screen(page)).toHaveAttribute('aria-label', 'Écran : Mi4');
    await page.keyboard.press('ArrowUp'); // ↑ : une octave au-dessus
    await tap(page, 'Digit3');
    await expect(screen(page)).toHaveAttribute('aria-label', 'Écran : Mi5');
    await page.keyboard.press('Space');

    await mode.selectOption({ label: '6. Drone' });
    await tap(page, 'Digit1');
    await tap(page, 'Digit4'); // remplace le drone
    await page.keyboard.press('ArrowUp'); // le drone tenu change de couleur
    await expect(screen(page)).toHaveAttribute('aria-label', 'Écran : Famaj7');
    await tap(page, 'Digit4'); // coupe le drone
    await page.keyboard.press('Space');

    await mode.selectOption({ label: '7. Batterie' });
    await expect(keys(page).first()).toContainText('Grosse c.');
    for (let kit = 0; kit < 5; kit++) {
      await select(page, 'Kit de batterie').selectOption(String(kit));
      for (let i = 1; i <= 7; i++) await tap(page, `Digit${i}`, 10);
    }
    await expect(screen(page)).toHaveAttribute('aria-label', 'Écran : TOM AIGU');
  });

  test('trains the ear: plays a mystery chord until the right degree is found', async ({ page }) => {
    await open(page);
    await tap(page, 'Digit1');
    await select(page, 'Mode').selectOption({ label: '8. Écoute' });
    await expect(keys(page).first()).toContainText('?');
    await expect(screen(page)).toHaveAttribute('aria-label', 'Écran : ?');
    await page.locator('.bezel').click(); // réécouter
    let found = false;
    for (let i = 1; i <= 7 && !found; i++) {
      await tap(page, `Digit${i}`);
      const label = await screen(page).getAttribute('aria-label');
      found = label!.includes('✓');
      if (!found) expect(label).toContain('✗');
    }
    expect(found).toBe(true);
  });

  test('plays every synthesized sound, the sampler and the vocoder', async ({ page }) => {
    await fakeDevices(page);
    await open(page);
    await tap(page, 'Digit1');
    const son = select(page, 'Son');
    for (let i = 0; i < 11; i++) {
      await son.selectOption(String(i));
      await tap(page, 'Digit1', 30);
      await tap(page, 'Digit5', 30);
    }
    await page.getByText('Micro : sampler & vocoder').click();
    await page.getByRole('button', { name: 'Son Sampler' }).click();
    await tap(page, 'Digit1'); // sans échantillon : rien ne sonne, l'écran le dit
    await page.locator('input[type=file]').setInputFiles({ name: 'la440.wav', mimeType: 'audio/wav', buffer: sineWav() });
    await expect(son).toHaveValue('11');
    await tap(page, 'Digit3', 150);
    await page.locator('input[type=file]').setInputFiles({ name: 'pas-un-son.wav', mimeType: 'audio/wav', buffer: Buffer.from('nope') });
    await page.getByRole('button', { name: '● Enregistrer 2 s' }).click();
    await wait(page, 2400);
    await page.getByRole('button', { name: 'Son Vocoder' }).click();
    await expect(son).toHaveValue('12');
    await wait(page, 300);
    await tap(page, 'Digit1', 300);
    expect(await page.evaluate(() => (window as any).chordpoche.vocoderPending)).toBe(false);
  });

  test('drives the effects from the panel and the wheel', async ({ page }) => {
    await open(page);
    await tap(page, 'Digit1');
    await page.getByText('Effets', { exact: true }).click();
    for (const fx of ['Réverb', 'Delay', 'Chorus', 'Drive', 'Filtre', 'Trémolo', 'Tape']) {
      await page.getByRole('checkbox', { name: fx }).check();
      await page.getByRole('slider', { name: `Dosage ${fx}` }).fill('0.8');
    }
    await page.getByRole('button', { name: '🎲 Effets aléatoires' }).click();
    await page.getByRole('button', { name: 'Tout couper' }).click();
    await expect(page.getByRole('checkbox', { name: 'Réverb' })).not.toBeChecked();
    await select(page, 'Tempo').fill('140');

    // molette : chaque cible, au glisser, à la molette de la souris et aux flèches
    const knob = page.getByRole('slider', { name: /Molette/ });
    const label = page.getByRole('button', { name: 'VOLUME' });
    const box = (await knob.boundingBox())!;
    for (let i = 0; i < 9; i++) {
      const before = Number(await knob.getAttribute('aria-valuenow'));
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2 + 30, { steps: 3 });
      await page.mouse.up();
      expect(Number(await knob.getAttribute('aria-valuenow'))).toBeLessThan(before + 1);
      await page.mouse.wheel(0, -200);
      await knob.focus();
      await page.keyboard.press('ArrowUp');
      await page.keyboard.press('ArrowDown');
      await page.locator('.wrap .lbl').click();
    }
    await expect(label).toBeVisible(); // revenu sur VOLUME après le tour complet
  });

  test('switches mode, sound and key with the function buttons', async ({ page }) => {
    await open(page);
    const fn = (name: string) => page.locator('.fn', { hasText: name });
    await fn('MODE').click();
    await expect(select(page, 'Mode')).toHaveValue('1');
    await fn('SON').click();
    await expect(select(page, 'Son')).toHaveValue('1');
    await fn('TON').click();
    await expect(keys(page).first()).toContainText('Do♯');
    // maintenir une fonction + un bouton d'accord : choix direct
    for (const [name, code, target, value] of [
      ['MODE', 'Digit3', 'Mode', '2'],
      ['SON', 'Digit4', 'Son', '3'],
      ['TON', 'Digit2', 'Gamme', '1'],
    ]) {
      await fn(name).hover();
      await page.mouse.down();
      await tap(page, code);
      await page.mouse.up();
      await expect(select(page, target)).toHaveValue(value);
    }
    // les mêmes au clavier : 8, 9, 0
    await tap(page, 'Digit8');
    await expect(select(page, 'Mode')).toHaveValue('3');
    await tap(page, 'Digit9');
    await expect(select(page, 'Son')).toHaveValue('4');
    await page.keyboard.down('Digit0');
    await tap(page, 'Digit7');
    await page.keyboard.up('Digit0');
    await expect(select(page, 'Gamme')).toHaveValue('6');
  });

  test('plays the drum machine in every style', async ({ page }) => {
    await open(page);
    await tap(page, 'Digit1');
    await page.keyboard.press('KeyB');
    await expect(page.locator('.fn', { hasText: 'BEAT' })).toHaveClass(/on/);
    const genre = select(page, 'Rythme (BEAT)');
    for (let g = 0; g < 8; g++) {
      await genre.selectOption(String(g));
      for (const v of ['0', '1']) {
        await select(page, 'Variation').selectOption(v);
        await wait(page, 260);
      }
    }
    await page.locator('.fn', { hasText: 'BEAT' }).click();
    await expect(page.locator('.fn', { hasText: 'BEAT' })).not.toHaveClass(/on/);
  });

  test('records looper layers aligned to the sample with the AudioWorklet', async ({ page }) => {
    await open(page);
    await tap(page, 'Digit1'); // démarre l'audio par un vrai geste
    const result = await page.evaluate(async () => {
      const cp = (window as any).chordpoche;
      const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
      const ctx: AudioContext = cp.audioContext;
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
      await sleep(1200); // laisse s'éteindre l'accord joué pour démarrer
      await cp.recPress();
      await sleep(150);
      const t1 = ctx.currentTime + 0.4;
      click(t1);
      await sleep(1300);
      await cp.recPress();
      await sleep(300);
      const first = cp.loopInfo;
      const err1 = peak(first.layers[0]) - Math.round((t1 - first.t0) * sr);
      await cp.recPress(); // superposition
      const t2 = ctx.currentTime + 0.35;
      click(t2);
      await sleep(first.len * 1000 + 600);
      const info = cp.loopInfo, N = info.layers[0].length;
      const err2 = peak(info.layers[1]) - ((Math.round((t2 - info.t0) * sr) % N) + N) % N;
      return { kind: cp.ui.captureKind, layers: info.layers.length, err1, err2 };
    });
    expect(result).toEqual({ kind: 'worklet', layers: 2, err1: 0, err2: 0 });
  });

  test('drives the looper from its buttons and keys', async ({ page }) => {
    await open(page);
    const play = page.getByRole('button', { name: /Lecture|Stop/ });
    const undo = page.getByRole('button', { name: 'Annuler' });
    await play.click(); // looper vide
    await tap(page, 'Digit1'); // démarre l'audio
    // deux appuis dans le même tour de boucle : boucle trop courte, rien n'est gardé
    await page.evaluate(async () => {
      const cp = (window as any).chordpoche;
      await cp.recPress();
      cp.recPress();
    });
    await wait(page, 200);
    await expect(page.locator('.led.on')).toHaveCount(0);

    await page.keyboard.press('KeyB'); // avec BEAT, la 1re boucle est arrondie à la mesure
    await page.keyboard.press('KeyR');
    await tap(page, 'Digit1', 400);
    await page.getByRole('button', { name: 'Enregistrer' }).click();
    await expect(page.getByRole('button', { name: 'Stop' })).toBeVisible();
    await page.keyboard.press('KeyB');
    await page.keyboard.press('KeyR'); // superposition…
    await tap(page, 'Digit5', 200);
    await page.keyboard.press('KeyR'); // …arrêtée en cours de route
    await page.keyboard.press('KeyP'); // stop
    await expect(page.getByRole('button', { name: 'Lecture' })).toBeVisible();
    await page.keyboard.press('KeyR'); // superposition qui relance la lecture
    await page.keyboard.press('KeyU'); // annulée
    await page.keyboard.press('KeyR');
    await play.click(); // stop pendant une superposition
    await play.click(); // relance
    await undo.click(); // retire la dernière couche
    await page.keyboard.press('KeyR');
    await page.keyboard.press('KeyU');
    // appui long sur ↶ : tout effacer
    await undo.hover();
    await page.mouse.down();
    await wait(page, 800);
    await page.mouse.up();
    await expect(page.locator('.led.on')).toHaveCount(0);
    await undo.click(); // rien à annuler
    await page.keyboard.press('KeyR');
    await tap(page, 'Digit3', 300);
    await page.keyboard.press('KeyP'); // la lecture fige aussi la 1re couche
    await expect.poll(() => page.evaluate(() => (window as any).chordpoche.ui.layers)).toBe(1);
  });

  test('talks MIDI: sends the notes played and plays the notes received', async ({ page }) => {
    await fakeDevices(page);
    await open(page);
    await page.getByText('MIDI (USB, DAW)').click();
    await page.getByRole('button', { name: 'Activer le MIDI' }).click();
    await select(page, 'Sortie').selectOption({ label: 'Synthé fictif' });
    await tap(page, 'Digit1');
    await select(page, 'Mode').selectOption({ label: '7. Batterie' });
    await tap(page, 'Digit1');
    const sent: number[][] = await page.evaluate(() => (window as any).__midiSent);
    expect(sent.some(([st]) => st === 0x90)).toBe(true); // note on, canal 1
    expect(sent.some(([st, n]) => st === 0x99 && n === 36)).toBe(true); // grosse caisse, canal 10
    await select(page, 'Entrée').selectOption({ label: 'Clavier fictif' });
    await page.evaluate(() => (window as any).__midiIn.onmidimessage({ data: new Uint8Array([0x90, 64, 100]) }));
    await expect(screen(page)).toHaveAttribute('aria-label', 'Écran : Mi4');
    await page.evaluate(() => (window as any).__midiIn.onmidimessage({ data: new Uint8Array([0x80, 64, 0]) }));
    await select(page, 'Son interne').selectOption({ label: 'Coupé (contrôleur seul)' });
    await select(page, 'Mode').selectOption({ label: '1. Jouer' });
    await tap(page, 'Digit2');
    await select(page, 'Sortie').selectOption({ label: '— aucune —' });
  });

  test('remembers its settings', async ({ page }) => {
    await open(page);
    await select(page, 'Tonalité').selectOption({ label: 'Ré' });
    await select(page, "Couleur de l'appareil").selectOption({ label: 'Crème rétro' });
    await select(page, 'Notation').selectOption('en');
    await wait(page, 400); // l'enregistrement est différé de 250 ms
    await open(page);
    await expect(keys(page).first()).toContainText('D');
    await expect(page.locator('.cp')).toHaveAttribute('data-theme', 'creme');
  });
});
