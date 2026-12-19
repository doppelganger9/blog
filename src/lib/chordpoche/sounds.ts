// ChordPoche — les 13 sons : synthèse soustractive, FM à 2 opérateurs, sampler et vocoder (ces deux-là dans engine).

export interface Voice { stop(t: number): void }

interface Wave { type: OscillatorType | 'organ'; detune?: number; ratio?: number; gain?: number }
export interface SubPreset {
  waves: Wave[]; a: number; d: number; s: number; r: number;
  cutoff: number; q?: number; f0?: number; f1?: number; fa?: number; f2?: number; fd?: number;
  vib?: number; breath?: number; click?: boolean; level?: number;
}
export interface FmPreset {
  ratio: number; index: number; isus: number; idecay: number; a: number; d: number; s: number; r: number;
  tine?: { ratio: number; index: number; decay: number }; level?: number;
}
export type Sound =
  | { name: string; k: 'sub'; o: SubPreset }
  | { name: string; k: 'fm'; o: FmPreset }
  | { name: string; k: 'sampler' | 'vocoder' };

export const SOUNDS: Sound[] = [
  { name: 'Super saw', k: 'sub', o: { waves: [{ type: 'sawtooth', detune: -10 }, { type: 'sawtooth', detune: 10 }, { type: 'sawtooth', ratio: 0.5, gain: 0.45 }], a: 0.008, d: 0.5, s: 0.65, r: 0.35, cutoff: 2400, q: 1.4, f0: 3, f1: 3, f2: 1, fd: 0.6, level: 0.75 } },
  { name: 'Cordes', k: 'sub', o: { waves: [{ type: 'sawtooth', detune: -14 }, { type: 'sawtooth' }, { type: 'sawtooth', detune: 13 }], a: 0.32, d: 1, s: 0.9, r: 0.9, cutoff: 3000, q: 0.6, vib: 0.004, level: 0.7 } },
  { name: 'Piano', k: 'sub', o: { waves: [{ type: 'triangle' }, { type: 'sine', ratio: 2, gain: 0.35 }, { type: 'sawtooth', gain: 0.12, detune: 3 }], a: 0.002, d: 1.6, s: 0, r: 0.35, cutoff: 2600, f0: 2.2, f1: 2.2, f2: 0.7, fd: 1.2, level: 1.15 } },
  { name: 'Piano FM', k: 'fm', o: { ratio: 1, index: 2.4, isus: 0.25, idecay: 0.9, a: 0.002, d: 1.8, s: 0.12, r: 0.45, tine: { ratio: 14, index: 1.6, decay: 0.06 }, level: 1 } },
  { name: 'Orgue', k: 'sub', o: { waves: [{ type: 'organ' }], a: 0.006, d: 0.1, s: 1, r: 0.07, cutoff: 9000, click: true, level: 0.8 } },
  { name: 'Flûte', k: 'sub', o: { waves: [{ type: 'sine' }, { type: 'triangle', ratio: 2, gain: 0.06 }], a: 0.09, d: 0.3, s: 0.85, r: 0.18, cutoff: 5000, vib: 0.006, breath: 0.12, level: 1.1 } },
  { name: 'Cuivres', k: 'sub', o: { waves: [{ type: 'sawtooth', detune: -6 }, { type: 'sawtooth', detune: 6 }], a: 0.05, d: 0.6, s: 0.8, r: 0.25, cutoff: 700, q: 2, f0: 0.6, f1: 4.5, fa: 0.07, f2: 2.4, fd: 0.8, level: 0.75 } },
  { name: 'Pluck', k: 'sub', o: { waves: [{ type: 'sawtooth' }, { type: 'square', detune: 7, gain: 0.5 }], a: 0.002, d: 0.45, s: 0, r: 0.2, cutoff: 900, q: 3, f0: 7, f1: 7, f2: 1, fd: 0.25, level: 0.9 } },
  { name: 'Cloche', k: 'fm', o: { ratio: 3.5, index: 4, isus: 0.1, idecay: 1.6, a: 0.002, d: 2.8, s: 0, r: 1.3, level: 0.8 } },
  { name: 'Chiptune', k: 'sub', o: { waves: [{ type: 'square' }], a: 0.002, d: 0.2, s: 0.55, r: 0.06, cutoff: 14000, level: 0.5 } },
  { name: 'Pad doux', k: 'sub', o: { waves: [{ type: 'sine' }, { type: 'triangle', ratio: 2, detune: 6, gain: 0.35 }, { type: 'sawtooth', detune: -7, gain: 0.12 }], a: 0.7, d: 1.2, s: 0.9, r: 1.6, cutoff: 1800, vib: 0.003, level: 1 } },
  { name: 'Sampler', k: 'sampler' },
  { name: 'Vocoder', k: 'vocoder' },
];

export function envOn(p: AudioParam, t: number, a: number, d: number, s: number, peak: number) {
  p.cancelScheduledValues(t);
  p.setValueAtTime(0.0001, t);
  p.linearRampToValueAtTime(peak, t + a);
  if (s < 1) p.setTargetAtTime(Math.max(peak * s, 0.0001), t + a, Math.max(d / 3, 0.005));
}

export function envOff(p: AudioParam, t: number, r: number) {
  if (p.cancelAndHoldAtTime) p.cancelAndHoldAtTime(t);
  else p.cancelScheduledValues(t);
  p.setTargetAtTime(0.0001, t, Math.max(r / 4, 0.005));
}

/** Ressources partagées par les voix : bruit blanc et onde d'orgue. */
export interface SoundKit { noise: AudioBuffer; organ: PeriodicWave }

export function makeSoundKit(ctx: AudioContext): SoundKit {
  const noise = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noise.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const organ = ctx.createPeriodicWave(new Float32Array(10), new Float32Array([0, 1, 0.75, 0.55, 0.35, 0, 0.3, 0, 0.22, 0]));
  return { noise, organ };
}

export function subVoice(ctx: AudioContext, kit: SoundKit, o: SubPreset, f: number, t: number, vel: number, out: AudioNode): Voice {
  const vg = ctx.createGain();
  const flt = ctx.createBiquadFilter();
  flt.type = 'lowpass';
  flt.Q.value = o.q ?? 0.7;
  const fc = Math.min(o.cutoff * (1 + (f / 1000) * 0.5), 18000), fa = o.fa ?? 0.002;
  flt.frequency.setValueAtTime(Math.min(fc * (o.f0 ?? 1), 20000), t);
  flt.frequency.linearRampToValueAtTime(Math.min(fc * (o.f1 ?? 1), 20000), t + fa);
  flt.frequency.setTargetAtTime(Math.min(fc * (o.f2 ?? 1), 20000), t + fa, (o.fd ?? 0.5) / 3);
  const srcs: AudioScheduledSourceNode[] = [];
  let vibGain: GainNode | null = null;
  if (o.vib) {
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 5.4;
    vibGain = ctx.createGain();
    vibGain.gain.setValueAtTime(0, t);
    vibGain.gain.linearRampToValueAtTime(f * o.vib, t + 0.5);
    lfo.connect(vibGain);
    lfo.start(t);
    srcs.push(lfo);
  }
  for (const w of o.waves) {
    const osc = ctx.createOscillator();
    if (w.type === 'organ') osc.setPeriodicWave(kit.organ);
    else osc.type = w.type;
    osc.frequency.value = f * (w.ratio ?? 1);
    osc.detune.value = (w.detune ?? 0) + (Math.random() - 0.5) * 4;
    vibGain?.connect(osc.frequency);
    const og = ctx.createGain();
    og.gain.value = w.gain ?? 1;
    osc.connect(og).connect(flt);
    osc.start(t);
    srcs.push(osc);
  }
  if (o.breath) {
    const n = ctx.createBufferSource();
    n.buffer = kit.noise;
    n.loop = true;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = f * 2;
    bp.Q.value = 2;
    const ng = ctx.createGain();
    ng.gain.value = o.breath;
    n.connect(bp).connect(ng).connect(flt);
    n.start(t, Math.random());
    srcs.push(n);
  }
  if (o.click) {
    const n = ctx.createBufferSource();
    n.buffer = kit.noise;
    const cg = ctx.createGain();
    cg.gain.setValueAtTime(0.25, t);
    cg.gain.exponentialRampToValueAtTime(0.001, t + 0.015);
    n.connect(cg).connect(vg);
    n.start(t, Math.random());
    n.stop(t + 0.03);
  }
  flt.connect(vg).connect(out);
  envOn(vg.gain, t, o.a, o.d, o.s, 0.16 * vel * (o.level ?? 1));
  return {
    stop(tt) {
      envOff(vg.gain, tt, o.r);
      for (const s of srcs) try { s.stop(tt + o.r * 3 + 0.05); } catch { /* déjà arrêtée */ }
    },
  };
}

export function fmVoice(ctx: AudioContext, o: FmPreset, f: number, t: number, vel: number, out: AudioNode): Voice {
  const car = ctx.createOscillator(), mod = ctx.createOscillator(), mg = ctx.createGain(), vg = ctx.createGain();
  car.frequency.value = f;
  mod.frequency.value = f * o.ratio;
  mg.gain.setValueAtTime(f * o.index, t);
  mg.gain.setTargetAtTime(f * o.index * o.isus, t, o.idecay / 3);
  mod.connect(mg).connect(car.frequency);
  const srcs = [car, mod];
  if (o.tine) {
    const tm = ctx.createOscillator(), tg = ctx.createGain();
    tm.frequency.value = f * o.tine.ratio;
    tg.gain.setValueAtTime(f * o.tine.index, t);
    tg.gain.setTargetAtTime(0, t, o.tine.decay / 3);
    tm.connect(tg).connect(car.frequency);
    tm.start(t);
    srcs.push(tm);
  }
  car.connect(vg).connect(out);
  car.start(t);
  mod.start(t);
  envOn(vg.gain, t, o.a, o.d, o.s, 0.17 * vel * (o.level ?? 1));
  return {
    stop(tt) {
      envOff(vg.gain, tt, o.r);
      for (const s of srcs) try { s.stop(tt + o.r * 3 + 0.05); } catch { /* déjà arrêtée */ }
    },
  };
}
