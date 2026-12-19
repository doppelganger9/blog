// ChordPoche — batterie synthétisée (5 kits) et rythmes de 16 pas (8 styles × 2 variations).

export const DRUMS = ['Grosse c.', 'Caisse cl.', 'Clap', 'Charley', 'Charley ouv.', 'Tom grave', 'Tom aigu'];
/** Notes General MIDI des 7 fûts (canal 10). */
export const DRUM_GM = [36, 38, 39, 42, 46, 45, 50];

interface Kit {
  name: string;
  kick: { f0: number; f1: number; sw: number; dec: number; click: number };
  sn: { tone: number; td: number; nd: number; hp: number };
  hat: { metal: boolean; dec: number; open: number };
  tom: number;
  lofi: boolean;
}

export const KITS: Kit[] = [
  { name: '808', kick: { f0: 110, f1: 42, sw: 0.07, dec: 0.9, click: 0 }, sn: { tone: 185, td: 0.1, nd: 0.2, hp: 1500 }, hat: { metal: true, dec: 0.05, open: 0.4 }, tom: 0.45, lofi: false },
  { name: '909', kick: { f0: 220, f1: 50, sw: 0.035, dec: 0.42, click: 0.5 }, sn: { tone: 215, td: 0.07, nd: 0.22, hp: 1100 }, hat: { metal: false, dec: 0.045, open: 0.3 }, tom: 0.3, lofi: false },
  { name: 'LinnDrum', kick: { f0: 120, f1: 55, sw: 0.025, dec: 0.3, click: 0.35 }, sn: { tone: 245, td: 0.06, nd: 0.16, hp: 2200 }, hat: { metal: false, dec: 0.035, open: 0.22 }, tom: 0.25, lofi: false },
  { name: 'Trap', kick: { f0: 95, f1: 36, sw: 0.1, dec: 1.5, click: 0.15 }, sn: { tone: 200, td: 0.05, nd: 0.14, hp: 2600 }, hat: { metal: true, dec: 0.025, open: 0.3 }, tom: 0.5, lofi: false },
  { name: 'Lo‑fi', kick: { f0: 130, f1: 48, sw: 0.04, dec: 0.35, click: 0.1 }, sn: { tone: 190, td: 0.08, nd: 0.18, hp: 900 }, hat: { metal: false, dec: 0.04, open: 0.25 }, tom: 0.3, lofi: true },
];

type Pattern = Partial<Record<'K' | 'S' | 'C' | 'H' | 'O' | 'T', string>>;
export const LANE = { K: 0, S: 1, C: 2, H: 3, O: 4, T: 5 } as const;

export const GENRES: { name: string; v: Pattern[] }[] = [
  { name: 'Pop', v: [
    { K: 'x.......x.x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' },
    { K: 'x.....x.x.......', S: '....x.......x..x', H: 'x.x.x.x.x.x.x...', O: '..............x.' }] },
  { name: 'Rock', v: [
    { K: 'x.......xx......', S: '....x.......x...', H: 'x.x.x.x.x.x.x.x.' },
    { K: 'x.x.....x.x.....', S: '....x.......x.xx', H: 'xxxxxxxxxxxxxxxx', T: '..............x.' }] },
  { name: 'Hip‑hop', v: [
    { K: 'x......x..x.....', S: '....x.......x...', H: 'x.x.x.x.x.x.x.xx' },
    { K: 'x.....xx..x..x..', S: '....x.......x...', H: 'x.xxx.x.x.xxx.x.', O: '.......x........' }] },
  { name: 'House', v: [
    { K: 'x...x...x...x...', C: '....x.......x...', H: 'x.x.x.x.x.x.x.x.', O: '..x...x...x...x.' },
    { K: 'x...x...x...x...', C: '....x.......x...', H: 'xxxxxxxxxxxxxxxx', O: '..x...x...x...x.', S: '.......x.......x' }] },
  { name: 'Funk', v: [
    { K: 'x..x..x...x..x..', S: '....x..x.x..x...', H: 'xxxxxxxxxxxxxxxx' },
    { K: 'x.x...x..xx.....', S: '....x.....x.x..x', H: 'x.xxx.xxx.xxx.x.', O: '...........x....' }] },
  { name: 'Bossa', v: [
    { K: 'x..xx..xx..xx..x', C: 'x..x..x...x..x..', H: 'x.x.x.x.x.x.x.x.' },
    { K: 'x..xx..xx..xx..x', C: '..x..x...x..x...', H: 'xxxxxxxxxxxxxxxx' }] },
  { name: 'Reggae', v: [
    { K: '........x.......', S: '........x.......', H: '..x...x...x...x.' },
    { K: 'x.......x.......', S: '........x.......', H: 'x.x.x.x.x.x.x.x.', O: '..x.......x.....' }] },
  { name: 'Trap', v: [
    { K: 'x......x.x......', S: '........x.......', H: 'x.x.x.xxx.x.xxx.' },
    { K: 'x.....x..xx.....', S: '........x.......', H: 'xxx.x.x.xxxxx.x.', O: '...............x' }] },
];

/** Joue un fût `lane` (0 à 6) du kit à l'instant t, vers `out`. */
export function hitDrum(ctx: AudioContext, noise: AudioBuffer, out: AudioNode, kit: Kit, lane: number, t: number, vel = 1) {
  const env = (node: AudioNode, peak: number, dec: number) => {
    const g = ctx.createGain();
    g.gain.setValueAtTime(peak * vel, t);
    g.gain.exponentialRampToValueAtTime(0.0008, t + dec);
    node.connect(g).connect(out);
  };
  const noiseSrc = (start: number, dur: number) => {
    const n = ctx.createBufferSource();
    n.buffer = noise;
    n.start(start, Math.random() * 1.5);
    n.stop(start + dur + 0.05);
    return n;
  };
  const tone = (f0: number, f1: number, sw: number, dec: number, peak: number, type: OscillatorType = 'sine') => {
    const o = ctx.createOscillator();
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + sw);
    env(o, peak, dec);
    o.start(t);
    o.stop(t + dec + 0.05);
  };
  const nz = (type: BiquadFilterType, f: number, q: number, dec: number, peak: number) => {
    const fl = ctx.createBiquadFilter();
    fl.type = type;
    fl.frequency.value = f;
    fl.Q.value = q;
    noiseSrc(t, dec).connect(fl);
    env(fl, peak, dec);
  };
  const metal = (dec: number, peak: number) => { // charleston métallique façon 808 : 6 carrés désaccordés
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 10000;
    const hp = ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 7000;
    bp.connect(hp);
    env(hp, peak, dec);
    for (const r of [2, 3, 4.16, 5.43, 6.79, 8.21]) {
      const o = ctx.createOscillator();
      o.type = 'square';
      o.frequency.value = 160 * r;
      o.connect(bp);
      o.start(t);
      o.stop(t + dec + 0.05);
    }
  };
  switch (lane) {
    case 0:
      tone(kit.kick.f0, kit.kick.f1, kit.kick.sw, kit.kick.dec, 1.1);
      if (kit.kick.click) nz('highpass', 3000, 0.7, 0.012, kit.kick.click * 0.6);
      break;
    case 1:
      tone(kit.sn.tone, kit.sn.tone * 0.8, 0.05, kit.sn.td + 0.05, 0.5, 'triangle');
      nz('highpass', kit.sn.hp, 0.7, kit.sn.nd, 0.6);
      break;
    case 2:
      for (let i = 0; i < 3; i++) {
        const tt = t + i * 0.011;
        const bp = ctx.createBiquadFilter();
        bp.type = 'bandpass';
        bp.frequency.value = 1250;
        bp.Q.value = 1.2;
        const g = ctx.createGain();
        g.gain.setValueAtTime(0.7 * vel, tt);
        g.gain.exponentialRampToValueAtTime(0.001, tt + (i === 2 ? 0.22 : 0.02));
        noiseSrc(tt, 0.2).connect(bp).connect(g).connect(out);
      }
      break;
    case 3: kit.hat.metal ? metal(kit.hat.dec, 0.35) : nz('highpass', 8000, 0.7, kit.hat.dec, 0.35); break;
    case 4: kit.hat.metal ? metal(kit.hat.open, 0.3) : nz('highpass', 7500, 0.7, kit.hat.open, 0.3); break;
    case 5: tone(130, 80, 0.12, kit.tom, 0.8); break;
    case 6: tone(210, 140, 0.1, kit.tom * 0.85, 0.7); break;
  }
}
