// ChordPoche — moteur : graphe Web Audio, effets, modes de jeu, horloge, looper, sampler, vocoder et MIDI.
// Une instance par composant <ChordPoche> : son état visible (`settings`, `ui`) est en runes Svelte,
// le reste (nœuds audio, voix en cours) reste en variables privées non réactives.
import workletUrl from './capture-worklet.js?url&no-inline'; // vrai fichier (pas de data: URL), pour une future CSP
import {
  JOY, ROMAN, SCALES, baseMidi, buildChord, chordName, chordSuffix, noteName, scaleSemi, voiceChord, type JoyDir,
} from './theory.ts';
import { MODES, REPEATS, FX_NAMES, DEFAULTS, loadSettings, saveSettings, type FxId, type ModeId, type Settings } from './settings.ts';
import { SOUNDS, envOff, envOn, fmVoice, makeSoundKit, subVoice, type SoundKit, type Voice } from './sounds.ts';
import { DRUMS, DRUM_GM, GENRES, KITS, LANE, hitDrum } from './drums.ts';

export { workletUrl };
export const MAX_LAYERS = 6;
const midiF = (m: number) => 440 * Math.pow(2, (m - 69) / 12);

interface NoteHandle { stopped: boolean; stop(t?: number): void }
interface Capture { kind: 'worklet' | 'scriptprocessor'; on(): void; off(): Promise<void>; disconnect(): void }
interface LoopRec { first: boolean; n: number; stopping?: boolean; chunks?: { L: Float32Array; R: Float32Array; t: number }[]; buf?: Float32Array[] }

export interface WheelTarget { id: string; name: string; get(): number; set(v: number): void; fmt(v: number): string }

export class ChordPocheEngine {
  // valeurs par défaut au prérendu ; restore() relit localStorage une fois monté (évite un écart d'hydratation)
  settings: Settings = $state(structuredClone(DEFAULTS));
  ui = $state({
    joy: 'C' as JoyDir,
    label: '',
    sub: 'touche un accord',
    toast: '',
    toastUntil: 0,
    down: [false, false, false, false, false, false, false],
    fnDown: -1,
    beatOn: false,
    layers: 0,
    recording: false,
    playing: false,
    earMsg: '',
    captureKind: '',
    midiEnabled: false,
    midiOutputs: [] as { id: string; name: string }[],
    midiInputs: [] as { id: string; name: string }[],
    midiOut: '',
    midiIn: '',
  });
  /** Fin du dernier flash de pulsation (performance.now) et s'il marque le temps fort. */
  flash = { until: 0, big: false };

  mode = $derived<ModeId>(MODES[this.settings.mode].id);
  /** Texte des 7 boutons : degré et accord (ou fût, ou note selon le mode). */
  keyLabels = $derived.by(() => {
    const s = this.settings, md = this.mode, joy = this.ui.joy;
    return ROMAN.map((roman, i) => {
      if (md === 'drums') return { top: String(i + 1), sub: DRUMS[i] };
      if (md === 'lead') return { top: roman, sub: noteName(s.key + scaleSemi(s.scale, i), s.notation) };
      if (md === 'ear') return { top: roman, sub: '?' };
      return { top: roman, sub: chordName(s, buildChord(s, i, joy)) };
    });
  });

  wheelTargets: WheelTarget[];

  #ctx: AudioContext | null = null;
  #A: Record<string, any> = {};
  #kit!: SoundKit;
  #live: NoteHandle[] = [];
  #held = new Map<number, { v?: NoteHandle[] }>();
  #drone: { deg: number; v: NoteHandle[] } | null = null;
  #lastDeg = 0;
  #strumDown = false;
  #fnUsed = false;
  #tick = 0;
  #nextT = 0;
  #clock = 0;
  #arp = { deg: null as number | null, notes: [] as number[], idx: 0, last: -1 };
  #rep = { deg: null as number | null };
  #ear = { target: -1, score: 0, total: 0 };
  #loop = { layers: [] as AudioBuffer[], srcs: [] as AudioBufferSourceNode[], len: 0, t0: 0, rec: null as LoopRec | null };
  #cap: Capture | null = null;
  #capReady: Promise<Capture> | null = null;
  #arming = false;
  #workletLoaded: Promise<void> | null = null;
  #mic: MediaStream | null = null;
  #sample: AudioBuffer | null = null;
  #voc: { carrierIn: GainNode } | null = null;
  #vocPending: Promise<unknown> | null = null;
  #midi: MIDIAccess | null = null;
  #midiOutPort: MIDIOutput | null = null;
  #midiInVoices = new Map<number, NoteHandle>();

  constructor() {
    const s = this.settings;
    const fx = (id: FxId): WheelTarget => ({
      id, name: FX_NAMES[id].toUpperCase(),
      get: () => s.fx[id].amt,
      set: (v) => { s.fx[id].amt = v; s.fx[id].on = true; this.applyFx(); },
      fmt: (v) => Math.round(v * 100) + '%',
    });
    this.wheelTargets = [
      { id: 'volume', name: 'VOLUME', get: () => s.volume, set: (v) => { s.volume = v; this.applyVolume(); }, fmt: (v) => Math.round(v * 100) + '%' },
      fx('reverb'), fx('delay'), fx('filter'), fx('drive'), fx('chorus'), fx('tape'), fx('tremolo'),
      { id: 'tempo', name: 'TEMPO', get: () => (s.bpm - 50) / 150, set: (v) => { s.bpm = Math.round(50 + v * 150); this.applyFx(); }, fmt: () => s.bpm + ' BPM' },
    ];
  }

  // ---------- Réglages ----------
  restore() { Object.assign(this.settings, loadSettings()); }
  save() { saveSettings($state.snapshot(this.settings)); }
  /** À appeler après un changement de réglage fait depuis l'interface. */
  changed(what?: string) {
    this.save();
    if (['key', 'scale', 'octave', 'inversion', 'bass'].includes(what)) this.#revoiceHeld();
    if (what === 'arp' || what === 'arpOct') if (this.#arp.deg !== null) this.#arp.notes = this.#buildArp(this.#arp.deg);
    if (what === 'bpm' || what === 'fx') this.applyFx();
    if (what === 'localOff') this.panic();
    if (what === 'kit' && this.mode === 'drums') this.ui.sub = KITS[this.settings.kit].name;
  }
  get wheel() { return this.wheelTargets.find((w) => w.id === this.settings.wheel) ?? this.wheelTargets[0]; }
  get audioReady() { return !!this.#ctx; }

  toast(msg: string, ms = 1100) { this.ui.toast = msg; this.ui.toastUntil = performance.now() + ms; }

  // ---------- Graphe audio ----------
  /** Démarre l'audio : à appeler dans un geste de l'utilisateur (clic, touche). */
  initAudio() {
    if (this.#ctx) { if (this.#ctx.state !== 'running') this.#ctx.resume(); return; }
    const ctx = (this.#ctx = new AudioContext({ latencyHint: 'interactive' }));
    try { (navigator as any).audioSession && ((navigator as any).audioSession.type = 'playback'); } catch { /* Safari < 17 */ }
    const A = this.#A, g = () => ctx.createGain();
    this.#kit = makeSoundKit(ctx);

    A.inst = g(); A.inst.gain.value = 0.9;
    A.shaper = ctx.createWaveShaper(); A.shaper.oversample = '2x'; A.drivePost = g();
    A.filter = ctx.createBiquadFilter(); A.filter.type = 'lowpass';
    // chorus : deux lignes à retard modulées en opposition de phase
    A.chIn = g(); A.chOut = g(); A.chWet = g();
    A.chIn.connect(A.chOut);
    const modDelay = (base: number, f: number, phase: number) => {
      const d = ctx.createDelay(0.1); d.delayTime.value = base;
      const o = ctx.createOscillator(); o.frequency.value = f;
      const og = g(); og.gain.value = 0.004 * phase;
      o.connect(og).connect(d.delayTime); o.start();
      return d;
    };
    A.chIn.connect(modDelay(0.018, 0.7, 1)).connect(A.chWet);
    A.chIn.connect(modDelay(0.024, 0.9, -1)).connect(A.chWet);
    A.chWet.connect(A.chOut);
    // tape : pleurage + bande passante réduite
    A.tapeDelay = ctx.createDelay(0.1); A.tapeDelay.delayTime.value = 0.012;
    const tapeLfo = ctx.createOscillator(); tapeLfo.frequency.value = 0.55;
    A.tapeDepth = g(); A.tapeDepth.gain.value = 0;
    tapeLfo.connect(A.tapeDepth).connect(A.tapeDelay.delayTime); tapeLfo.start();
    A.tapeLp = ctx.createBiquadFilter(); A.tapeLp.type = 'lowpass';
    // trémolo
    A.trem = g(); A.tremLfo = ctx.createOscillator(); A.tremDepth = g(); A.tremDepth.gain.value = 0;
    A.tremLfo.connect(A.tremDepth).connect(A.trem.gain); A.tremLfo.start();

    A.mix = g();
    A.inst.connect(A.shaper).connect(A.drivePost).connect(A.filter).connect(A.chIn);
    A.chOut.connect(A.tapeDelay).connect(A.tapeLp).connect(A.trem).connect(A.mix);
    A.master = g();
    A.limiter = ctx.createDynamicsCompressor();
    A.limiter.threshold.value = -8; A.limiter.knee.value = 6; A.limiter.ratio.value = 12; A.limiter.attack.value = 0.003; A.limiter.release.value = 0.15;
    A.mix.connect(A.master);
    // delay pointé, en envoi
    A.dSend = g(); A.delay = ctx.createDelay(2); A.dFb = g(); A.dLp = ctx.createBiquadFilter(); A.dLp.frequency.value = 3500;
    A.mix.connect(A.dSend).connect(A.delay).connect(A.dLp).connect(A.dFb).connect(A.delay); A.dLp.connect(A.master);
    // réverbe à convolution (réponse impulsionnelle générée)
    A.rSend = g(); A.verb = ctx.createConvolver(); A.verb.buffer = this.#impulse(2.8, 2.6);
    A.mix.connect(A.rSend).connect(A.verb).connect(A.master);
    // batterie : passe à côté des effets d'insert, un peu de réverbe
    A.drums = g(); A.drums.gain.value = 0.9; A.drumLp = ctx.createBiquadFilter(); A.drumLp.frequency.value = 20000;
    A.drums.connect(A.drumLp).connect(A.master);
    const drumVerb = g(); drumVerb.gain.value = 0.12; A.drumLp.connect(drumVerb).connect(A.verb);

    A.master.connect(A.limiter).connect(ctx.destination);
    // looper : la prise se fait sur master, la relecture entre après (pas de réenregistrement des couches)
    A.loopBus = g(); A.loopBus.connect(A.limiter);
    this.#capReady = this.#makeCapture(A.master, (L, R, t) => this.#loopCapture(L, R, t)).then((c) => {
      this.ui.captureKind = c.kind;
      return (this.#cap = c);
    });

    this.applyFx();
    this.applyVolume();
    this.#nextT = ctx.currentTime + 0.05;
    this.#clock = window.setInterval(() => this.#schedule(), 25);
  }

  /** Coupe tout et libère l'audio, le micro et le MIDI (démontage du composant). */
  destroy() {
    this.panic();
    clearInterval(this.#clock);
    this.#mic?.getTracks().forEach((t) => t.stop());
    this.#midi?.inputs.forEach((p) => (p.onmidimessage = null));
    this.#ctx?.close();
    this.#ctx = null;
  }

  get #now() { return this.#ctx!.currentTime; }

  #impulse(sec: number, decay: number) {
    const ctx = this.#ctx!, len = Math.floor(ctx.sampleRate * sec), b = ctx.createBuffer(2, len, ctx.sampleRate);
    for (let c = 0; c < 2; c++) {
      const d = b.getChannelData(c);
      for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, decay);
    }
    return b;
  }

  applyFx() {
    if (!this.#ctx) return;
    const f = this.settings.fx, A = this.#A, t = this.#now;
    const set = (p: AudioParam, v: number) => p.setTargetAtTime(v, t, 0.03);
    A.shaper.curve = f.drive.on ? driveCurve(1 + f.drive.amt * 25) : null;
    set(A.drivePost.gain, f.drive.on ? 1 / (1 + f.drive.amt * 1.8) : 1);
    set(A.filter.frequency, f.filter.on ? 120 * Math.pow(2, f.filter.amt * 7.3) : 20000);
    set(A.filter.Q, f.filter.on ? 5 : 0.7);
    set(A.chWet.gain, f.chorus.on ? f.chorus.amt * 0.8 : 0);
    set(A.tapeDepth.gain, f.tape.on ? f.tape.amt * 0.0035 : 0);
    set(A.tapeLp.frequency, f.tape.on ? 9000 - f.tape.amt * 6000 : 20000);
    set(A.tremDepth.gain, f.tremolo.on ? f.tremolo.amt * 0.5 : 0);
    set(A.trem.gain, f.tremolo.on ? 1 - f.tremolo.amt * 0.5 : 1);
    A.tremLfo.frequency.setTargetAtTime(2 + f.tremolo.amt * 7, t, 0.05);
    set(A.dSend.gain, f.delay.on ? 0.25 + f.delay.amt * 0.45 : 0);
    set(A.dFb.gain, f.delay.on ? 0.2 + f.delay.amt * 0.55 : 0);
    set(A.delay.delayTime, (60 / this.settings.bpm) * 0.75);
    set(A.rSend.gain, f.reverb.on ? f.reverb.amt * 1.1 : 0);
  }
  applyVolume() { if (this.#ctx) this.#A.master.gain.setTargetAtTime(this.settings.volume ** 2 * 1.2, this.#now, 0.02); }

  randomFx() {
    this.initAudio();
    for (const k in this.settings.fx) {
      const fx = this.settings.fx[k as FxId];
      fx.on = Math.random() < 0.45;
      fx.amt = Math.round(Math.random() * 80 + 10) / 100;
    }
    this.settings.fx.reverb.on = true;
    this.changed('fx');
    this.toast('🎲 EFFETS');
  }
  fxOff() { for (const k in this.settings.fx) this.settings.fx[k as FxId].on = false; this.changed('fx'); this.toast('EFFETS OFF'); }

  // ---------- Prise audio (looper, sampler) ----------
  // AudioWorklet daté à l'échantillon près ; ScriptProcessor en secours (vieux navigateurs).
  async #makeCapture(source: AudioNode, onChunk: (L: Float32Array, R: Float32Array, t: number) => void): Promise<Capture> {
    const ctx = this.#ctx!;
    const mute = ctx.createGain(); mute.gain.value = 0; mute.connect(ctx.destination);
    try {
      this.#workletLoaded ??= ctx.audioWorklet ? ctx.audioWorklet.addModule(workletUrl) : Promise.reject(new Error('AudioWorklet absent'));
      await this.#workletLoaded;
      const node = new AudioWorkletNode(ctx, 'cp-capture', { numberOfInputs: 1, numberOfOutputs: 1, outputChannelCount: [1], channelCount: 2, channelCountMode: 'explicit' });
      source.connect(node); node.connect(mute);
      let done: (() => void) | null = null;
      node.port.onmessage = (e) => {
        const d = e.data;
        if (d.L) onChunk(d.L, d.R, d.t);
        if (d.done && done) { done(); done = null; }
      };
      return {
        kind: 'worklet',
        on: () => node.port.postMessage({ on: true }),
        off: () => new Promise<void>((res) => { done = res; node.port.postMessage({ on: false }); }),
        disconnect: () => { try { source.disconnect(node); } catch { /* déjà fait */ } node.disconnect(); mute.disconnect(); },
      };
    } catch {
      const sp = ctx.createScriptProcessor(2048, 2, 2);
      let active = false;
      sp.onaudioprocess = (e) => {
        if (!active) return;
        const b = e.inputBuffer;
        onChunk(new Float32Array(b.getChannelData(0)), new Float32Array(b.getChannelData(b.numberOfChannels > 1 ? 1 : 0)), e.playbackTime ?? this.#now);
      };
      source.connect(sp); sp.connect(mute);
      return {
        kind: 'scriptprocessor',
        on: () => { active = true; },
        off: () => { active = false; return Promise.resolve(); },
        disconnect: () => { try { source.disconnect(sp); } catch { /* déjà fait */ } sp.disconnect(); mute.disconnect(); },
      };
    }
  }

  // ---------- Micro : sampler & vocoder ----------
  async #getMic() {
    this.#mic ??= await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } });
    return this.#mic;
  }

  async recordSample() {
    this.initAudio();
    let stream: MediaStream;
    try { stream = await this.#getMic(); } catch { this.toast('MICRO REFUSÉ'); return; }
    const ctx = this.#ctx!, src = ctx.createMediaStreamSource(stream), chunks: Float32Array[] = [], total = ctx.sampleRate * 2;
    let got = 0, full: () => void;
    const filled = new Promise<void>((res) => (full = res));
    const cap = await this.#makeCapture(src, (L) => {
      if (got >= total) return;
      chunks.push(L); got += L.length;
      if (got >= total) full();
    });
    this.toast('● ENREG. 2 s', 2000);
    cap.on(); await filled; await cap.off(); cap.disconnect(); src.disconnect();
    const all = new Float32Array(got);
    let off = 0;
    for (const c of chunks) { all.set(c, off); off += c.length; }
    this.#setSample(all);
  }

  async loadSampleFile(file: File) {
    this.initAudio();
    try {
      const b = await this.#ctx!.decodeAudioData(await file.arrayBuffer());
      this.#setSample(b.getChannelData(0).slice(0, this.#ctx!.sampleRate * 6));
    } catch { this.toast('FICHIER ILLISIBLE'); }
  }

  #setSample(data: Float32Array) {
    let peak = 0;
    for (let i = 0; i < data.length; i++) peak = Math.max(peak, Math.abs(data[i]));
    if (peak < 0.005) { this.toast('SILENCE…'); return; }
    let start = 0;
    while (start < data.length && Math.abs(data[start]) < peak * 0.08) start++;
    start = Math.max(0, start - 200);
    const ctx = this.#ctx!, len = data.length - start, b = ctx.createBuffer(1, len, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (data[start + i] / peak) * 0.9;
    this.#sample = b;
    this.selectSound(SOUNDS.findIndex((s) => s.k === 'sampler'));
    this.toast('ÉCHANTILLON OK');
  }

  #samplerVoice(m: number, t: number, vel: number): Voice {
    if (!this.#sample) { this.toast("PAS D'ÉCHANTILLON"); return { stop() {} }; }
    const ctx = this.#ctx!, src = ctx.createBufferSource(), g = ctx.createGain();
    src.buffer = this.#sample;
    src.playbackRate.value = Math.pow(2, (m - 60) / 12);
    src.connect(g).connect(this.#A.inst);
    src.start(t);
    envOn(g.gain, t, 0.004, 0.1, 1, 0.5 * vel);
    return { stop(tt) { envOff(g.gain, tt, 0.15); try { src.stop(tt + 0.5); } catch { /* finie */ } } };
  }

  async #ensureVocoder() {
    if (this.#voc) return this.#voc;
    this.initAudio();
    let stream: MediaStream;
    try { stream = await this.#getMic(); } catch { this.toast('MICRO REFUSÉ'); return null; }
    const ctx = this.#ctx!, src = ctx.createMediaStreamSource(stream), pre = ctx.createGain();
    pre.gain.value = 3; src.connect(pre);
    const carrierIn = ctx.createGain(), out = ctx.createGain();
    out.gain.value = 9; out.connect(this.#A.inst);
    const rect = new Float32Array(1024);
    for (let i = 0; i < 1024; i++) rect[i] = Math.abs(i / 511.5 - 1);
    const N = 18, lo = 140, hi = 7200;
    const band = (f: number) => { const b = ctx.createBiquadFilter(); b.type = 'bandpass'; b.frequency.value = f; b.Q.value = 7; return b; };
    for (let i = 0; i < N; i++) {
      // 18 bandes : l'enveloppe de la voix dans chaque bande module le gain de la même bande de l'accord
      const f = lo * Math.pow(hi / lo, i / (N - 1));
      const ws = ctx.createWaveShaper(); ws.curve = rect;
      const lp = ctx.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 28;
      const vca = ctx.createGain(); vca.gain.value = 0;
      pre.connect(band(f)).connect(band(f)).connect(ws).connect(lp).connect(vca.gain);
      carrierIn.connect(band(f)).connect(band(f)).connect(vca).connect(out);
    }
    const sib = ctx.createBiquadFilter(); sib.type = 'highpass'; sib.frequency.value = 6000;
    const sg = ctx.createGain(); sg.gain.value = 0.25;
    pre.connect(sib).connect(sg).connect(this.#A.inst);
    this.#voc = { carrierIn };
    this.toast('VOCODER PRÊT');
    return this.#voc;
  }

  #vocoderVoice(f: number, t: number, vel: number): Voice {
    if (!this.#voc) { this.#vocPending ??= this.#ensureVocoder().finally(() => (this.#vocPending = null)); return { stop() {} }; }
    const ctx = this.#ctx!, o = ctx.createOscillator(), o2 = ctx.createOscillator(), g = ctx.createGain();
    o.type = o2.type = 'sawtooth';
    o.frequency.value = o2.frequency.value = f;
    o2.detune.value = 8;
    o.connect(g); o2.connect(g); g.connect(this.#voc.carrierIn);
    o.start(t); o2.start(t);
    envOn(g.gain, t, 0.01, 0.1, 1, 0.35 * vel);
    return { stop(tt) { envOff(g.gain, tt, 0.12); try { o.stop(tt + 0.5); o2.stop(tt + 0.5); } catch { /* finie */ } } };
  }

  // ---------- Notes ----------
  #noteOn(m: number, vel = 0.85, t = this.#now, ch = 0): NoteHandle {
    this.#midiSend(0x90 | ch, m, vel * 127, t);
    let v: Voice = { stop() {} };
    if (!this.settings.localOff) {
      const snd = SOUNDS[this.settings.sound];
      if (snd.k === 'sampler') v = this.#samplerVoice(m, t, vel);
      else if (snd.k === 'vocoder') v = this.#vocoderVoice(midiF(m), t, vel);
      else if (snd.k === 'fm') v = fmVoice(this.#ctx!, snd.o, midiF(m), t, vel, this.#A.inst);
      else if (snd.k === 'sub') v = subVoice(this.#ctx!, this.#kit, snd.o, midiF(m), t, vel, this.#A.inst);
    }
    const live = this.#live;
    const h: NoteHandle = {
      stopped: false,
      stop: (tt = this.#now) => {
        if (h.stopped) return;
        h.stopped = true;
        v.stop(Math.max(tt, this.#now));
        this.#midiSend(0x80 | ch, m, 0, tt);
        const i = live.indexOf(h);
        if (i >= 0) live.splice(i, 1);
      },
    };
    live.push(h);
    if (live.length > 36) live[0].stop(); // polyphonie bornée : on vole la plus ancienne
    return h;
  }

  #notesFor(deg: number) { return voiceChord(this.settings, buildChord(this.settings, deg, this.ui.joy)); }

  #playChordNow(deg: number, strum = 0) {
    const { notes, bass } = this.#notesFor(deg), t = this.#now, vs: NoteHandle[] = [];
    bass.forEach((m) => vs.push(this.#noteOn(m, 0.8, t)));
    let ord = notes;
    if (strum) { this.#strumDown = !this.#strumDown; if (this.#strumDown) ord = [...notes].reverse(); }
    ord.forEach((m, i) => vs.push(this.#noteOn(m, 0.85 - i * 0.02, t + i * strum)));
    return vs;
  }

  #display(deg: number) {
    const s = this.settings;
    this.#lastDeg = deg;
    this.ui.label = chordName(s, buildChord(s, deg, this.ui.joy));
    this.ui.sub = ROMAN[deg] + (JOY[this.ui.joy].lbl ? ' · ' + JOY[this.ui.joy].lbl : '');
  }

  /** Libellé de l'écran au repos : l'accord du Ier degré. */
  get idleLabel() { return noteName(this.settings.key, this.settings.notation) + chordSuffix(buildChord(this.settings, 0).ints); }

  // ---------- Boutons d'accords ----------
  press(i: number) {
    this.initAudio();
    this.ui.down[i] = true;
    if (this.ui.fnDown >= 0) { this.#fnUsed = true; this.#fnSelect(this.ui.fnDown, i); return; }
    const s = this.settings, now = this.#now;
    switch (this.mode) {
      case 'play': this.#display(i); this.#held.set(i, { v: this.#playChordNow(i) }); break;
      case 'strum': this.#display(i); this.#held.set(i, { v: this.#playChordNow(i, s.strum / 1000) }); break;
      case 'arp':
        this.#display(i); this.#held.set(i, {});
        Object.assign(this.#arp, { deg: i, notes: this.#buildArp(i), idx: 0 });
        this.#arpStep(now, (60 / s.bpm / 4) * s.arpRate * 0.85);
        break;
      case 'repeat': this.#display(i); this.#held.set(i, {}); this.#rep.deg = i; break;
      case 'lead': {
        const y = JOY[this.ui.joy].y, m = baseMidi(s) + scaleSemi(s.scale, i) + (y < 0 ? 12 : y > 0 ? -12 : 0);
        this.ui.label = noteName(m, s.notation) + (Math.floor(m / 12) - 1);
        this.ui.sub = 'degré ' + (i + 1);
        this.#held.set(i, { v: [this.#noteOn(m, 0.9)] });
        break;
      }
      case 'drone':
        if (this.#drone?.deg === i) { this.#drone.v.forEach((v) => v.stop()); this.#drone = null; this.ui.sub = 'drone coupé'; }
        else {
          this.#drone?.v.forEach((v) => v.stop(now + 0.05));
          this.#display(i);
          this.#drone = { deg: i, v: this.#playChordNow(i) };
          this.ui.sub += ' · tenu';
        }
        break;
      case 'drums': this.#drum(i, now); this.ui.label = DRUMS[i].toUpperCase(); this.ui.sub = KITS[s.kit].name; break;
      case 'ear': this.#earAnswer(i); break;
    }
  }

  release(i: number) {
    this.ui.down[i] = false;
    const h = this.#held.get(i);
    this.#held.delete(i);
    h?.v?.forEach((v) => v.stop());
    const other = [...this.#held.keys()].pop();
    if (this.mode === 'arp' && this.#arp.deg === i) {
      if (other !== undefined) { this.#arp.deg = other; this.#arp.notes = this.#buildArp(other); } else this.#arp.deg = null;
    }
    if (this.mode === 'repeat' && this.#rep.deg === i) this.#rep.deg = other ?? null;
  }

  releaseAll() { for (const i of [...this.#held.keys()]) this.release(i); }

  #revoiceHeld() {
    if (!this.#ctx) return;
    const md = this.mode;
    if (md === 'play' || md === 'strum') {
      for (const [i, h] of this.#held) { h.v?.forEach((v) => v.stop()); h.v = this.#playChordNow(i, md === 'strum' ? this.settings.strum / 1000 : 0); this.#display(i); }
    }
    if (md === 'drone' && this.#drone) {
      const d = this.#drone.deg;
      this.#drone.v.forEach((v) => v.stop(this.#now + 0.05));
      this.#drone = { deg: d, v: this.#playChordNow(d) };
      this.#display(d);
      this.ui.sub += ' · tenu';
    }
    if (md === 'arp' && this.#arp.deg !== null) { this.#arp.notes = this.#buildArp(this.#arp.deg); this.#display(this.#arp.deg); }
    if (md === 'repeat' && this.#rep.deg !== null) this.#display(this.#rep.deg);
  }

  // ---------- Joystick ----------
  setJoy(d: JoyDir) {
    if (d === this.ui.joy) return;
    this.ui.joy = d;
    this.#revoiceHeld();
    if (!this.#held.size && !this.#drone) this.ui.sub = ROMAN[this.#lastDeg] + (JOY[d].lbl ? ' · ' + JOY[d].lbl : '');
  }

  panic() {
    this.#held.forEach((h) => h.v?.forEach((v) => v.stop()));
    this.#held.clear();
    if (this.#ctx) [...this.#live].forEach((v) => v.stop());
    this.#arp.deg = null;
    this.#rep.deg = null;
    this.#drone = null;
    this.ui.down = this.ui.down.map(() => false);
    if (this.#midiOutPort) for (let c = 0; c < 16; c++) this.#midiOutPort.send([0xb0 | c, 123, 0]);
  }

  // ---------- Écoute ----------
  #earNext() {
    this.#ear.target = Math.floor(Math.random() * 7);
    this.ui.earMsg = 'Quel degré ?';
    this.ui.label = '?';
    this.ui.sub = `score ${this.#ear.score}/${this.#ear.total}`;
    setTimeout(() => this.earReplay(), 350);
  }
  earReplay() {
    if (this.#ear.target < 0 || !this.#ctx) return;
    this.#playChordNow(this.#ear.target).forEach((v) => v.stop(this.#now + 1.1));
  }
  #earAnswer(i: number) {
    const ear = this.#ear;
    if (ear.target < 0) { this.#earNext(); return; }
    this.#playChordNow(i).forEach((v) => v.stop(this.#now + 0.8));
    ear.total++;
    if (i === ear.target) { ear.score++; this.ui.label = '✓ ' + ROMAN[i]; this.ui.earMsg = 'Bravo !'; setTimeout(() => this.#earNext(), 1100); }
    else { this.ui.label = '✗ ' + ROMAN[i]; this.ui.earMsg = 'Raté, réécoute'; setTimeout(() => this.earReplay(), 1000); }
    this.ui.sub = `score ${ear.score}/${ear.total}`;
  }

  // ---------- MODE / SON / TON ----------
  selectMode(n: number) {
    this.panic();
    this.settings.mode = (n + MODES.length) % MODES.length;
    this.save();
    if (this.mode === 'ear') { this.initAudio(); this.#earNext(); } else this.#ear.target = -1;
    this.toast(MODES[this.settings.mode].name);
  }
  selectSound(n: number) {
    this.settings.sound = (n + SOUNDS.length) % SOUNDS.length;
    this.save();
    if (SOUNDS[this.settings.sound].k === 'vocoder') this.#ensureVocoder();
    this.toast(SOUNDS[this.settings.sound].name.toUpperCase());
  }
  fnDown(n: number) { this.initAudio(); this.ui.fnDown = n; this.#fnUsed = false; }
  fnUp(n: number) {
    if (this.ui.fnDown !== n) return;
    this.ui.fnDown = -1;
    if (this.#fnUsed) return;
    if (n === 0) this.selectMode(this.settings.mode + 1);
    if (n === 1) this.selectSound(this.settings.sound + 1);
    if (n === 2) {
      this.settings.key = (this.settings.key + 1) % 12;
      this.changed('key');
      this.toast('TON : ' + noteName(this.settings.key, this.settings.notation));
    }
  }
  /** Fonction maintenue + bouton d'accord : choix direct du mode, du son ou de la gamme. */
  #fnSelect(n: number, i: number) {
    if (n === 0 && i < MODES.length) this.selectMode(i);
    if (n === 1) this.selectSound(i);
    if (n === 2) { this.settings.scale = i; this.changed('scale'); this.toast(SCALES[i].name.toUpperCase()); }
  }

  // ---------- Molette ----------
  wheelBy(d: number) {
    this.initAudio();
    const w = this.wheel, v = Math.min(1, Math.max(0, w.get() + d));
    w.set(v);
    this.save();
    this.toast(w.name + ' ' + w.fmt(v), 700);
  }
  cycleWheel() {
    const i = this.wheelTargets.indexOf(this.wheel);
    this.settings.wheel = this.wheelTargets[(i + 1) % this.wheelTargets.length].id;
    this.save();
    this.toast('MOLETTE : ' + this.wheel.name);
  }

  // ---------- Batterie & horloge (pas de double croche) ----------
  #drum(lane: number, t: number, vel = 1) {
    this.initAudio();
    this.#midiSend(0x99, DRUM_GM[lane], vel * 120, t);
    this.#midiSend(0x89, DRUM_GM[lane], 0, t + 0.1);
    if (this.settings.localOff) return;
    const kit = KITS[this.settings.kit];
    this.#A.drumLp.frequency.setTargetAtTime(kit.lofi ? 3800 : 20000, t, 0.01);
    hitDrum(this.#ctx!, this.#kit.noise, this.#A.drums, kit, lane, t, vel);
  }

  toggleBeat() {
    this.initAudio();
    this.ui.beatOn = !this.ui.beatOn;
    if (this.ui.beatOn) this.#tick = Math.ceil(this.#tick / 16) * 16;
    this.toast(this.ui.beatOn ? 'BEAT ' + GENRES[this.settings.genre].name.toUpperCase() : 'BEAT OFF');
  }

  #schedule() {
    if (!this.#ctx) return;
    const step = 60 / this.settings.bpm / 4, now = this.#now;
    if (this.#nextT < now - 0.2) this.#nextT = now + 0.02; // onglet en arrière-plan : on se recale
    while (this.#nextT < now + 0.12) { this.#onTick(this.#tick, this.#nextT, step); this.#nextT += step; this.#tick++; }
  }

  #onTick(n: number, t: number, step: number) {
    const s = this.settings, s16 = n % 16;
    if (this.ui.beatOn) {
      const pat = GENRES[s.genre].v[s.variation] ?? GENRES[s.genre].v[0];
      for (const k in pat) if (pat[k][s16] === 'x') this.#drum(LANE[k], t, k === 'H' ? (s16 % 4 === 0 ? 0.9 : 0.55) : 1);
    }
    if (s16 % 4 === 0) setTimeout(() => (this.flash = { until: performance.now() + 110, big: s16 === 0 }), Math.max(0, (t - this.#now) * 1000));
    const arp = this.#arp;
    if (arp.deg !== null && n % s.arpRate === 0 && t - arp.last > step * s.arpRate * 0.55) this.#arpStep(t, step * s.arpRate * 0.85);
    if (this.#rep.deg !== null && REPEATS[s.repeat].p[s16] === 'x') {
      const { notes, bass } = this.#notesFor(this.#rep.deg);
      [...bass, ...notes].forEach((m) => this.#noteOn(m, s16 % 4 === 0 ? 0.9 : 0.7, t).stop(t + step * 0.9));
    }
  }

  get pulsing() { return this.ui.beatOn || this.#arp.deg !== null || this.#rep.deg !== null; }

  #buildArp(deg: number) {
    const { notes } = this.#notesFor(deg), s = this.settings;
    let all: number[] = [];
    for (let o = 0; o < s.arpOct; o++) all.push(...notes.map((n) => n + 12 * o));
    all.sort((a, b) => a - b);
    if (s.arp === 'down') all.reverse();
    else if (s.arp === 'updown') all = all.concat(all.slice(1, -1).reverse());
    else if (s.arp === 'pinky') { const top = all[all.length - 1]; all = all.slice(0, -1).flatMap((n) => [n, top]); }
    return all;
  }

  #arpStep(t: number, dur: number) {
    const arp = this.#arp;
    if (!arp.notes.length) return;
    const m = this.settings.arp === 'random' ? arp.notes[Math.floor(Math.random() * arp.notes.length)] : arp.notes[arp.idx % arp.notes.length];
    arp.idx++;
    arp.last = t;
    this.#noteOn(m, arp.idx % 4 === 1 ? 0.9 : 0.72, t).stop(t + dur);
  }

  // ---------- Looper (audio, 6 couches calées à l'échantillon) ----------
  /** Chaque paquet arrive avec t = heure audio de son premier échantillon. */
  #loopCapture(L: Float32Array, R: Float32Array, t: number) {
    const r = this.#loop.rec;
    if (!r) return;
    if (r.first) { r.chunks!.push({ L, R, t }); r.n += L.length; return; }
    const sr = this.#ctx!.sampleRate, buf = r.buf!, N = buf[0].length;
    let pos = Math.round((t - this.#loop.t0) * sr) % N;
    if (pos < 0) pos += N;
    for (let i = 0; i < L.length && r.n < N; i++, r.n++) { buf[0][pos] += L[i]; buf[1][pos] += R[i]; pos = (pos + 1) % N; }
    if (r.n >= N) this.#finishOverdub();
  }

  #syncLoop() {
    const lp = this.#loop;
    this.ui.layers = lp.layers.length;
    this.ui.recording = !!lp.rec;
    this.ui.playing = lp.srcs.length > 0;
  }

  /** Avancement de la boucle (0 à 1), pour l'écran. */
  get loopProgress() {
    const lp = this.#loop;
    if (!this.ui.playing || !lp.len || !this.#ctx) return 0;
    return ((((this.#now - lp.t0) % lp.len) + lp.len) % lp.len) / lp.len;
  }

  async recPress() {
    this.initAudio();
    const lp = this.#loop;
    if (lp.rec) { lp.rec.first ? this.#stopFirst() : this.#finishOverdub(); return; }
    if (lp.layers.length >= MAX_LAYERS) { this.toast('6 COUCHES MAX'); return; }
    if (this.#arming) return; // 2e appui pendant le chargement du worklet : ignoré
    this.#arming = true;
    try { await this.#capReady; } finally { this.#arming = false; }
    if (!lp.layers.length) { lp.rec = { first: true, chunks: [], n: 0 }; this.toast('● ENREG.'); }
    else {
      if (!this.ui.playing) this.#startLoop();
      const N = lp.layers[0].length;
      lp.rec = { first: false, n: 0, buf: [new Float32Array(N), new Float32Array(N)] };
      this.toast('● SUPERPOSITION');
    }
    this.#cap!.on();
    this.#syncLoop();
  }

  /** Fin de la 1re couche : on attend le dernier paquet du worklet avant de figer la boucle. */
  #stopFirst() {
    const r = this.#loop.rec;
    if (!r || r.stopping) return;
    r.stopping = true;
    this.#cap!.off().then(() => { if (this.#loop.rec === r) this.#finishFirst(); });
  }

  #finishFirst() {
    const lp = this.#loop, r = lp.rec!, sr = this.#ctx!.sampleRate;
    lp.rec = null;
    const chunks = r.chunks!;
    if (!chunks.length) { this.toast('TROP COURT'); this.#syncLoop(); return; }
    // chaque paquet est posé à sa propre date : un trou dans la prise reste un silence, sans décaler la suite
    const start = chunks[0].t, last = chunks[chunks.length - 1];
    let n = Math.round((last.t - start) * sr) + last.L.length;
    if (this.ui.beatOn) { const bar = Math.round((60 / this.settings.bpm) * 4 * sr); n = Math.max(bar, Math.round(n / bar) * bar); }
    if (n < sr * 0.25) { this.toast('TROP COURT'); this.#syncLoop(); return; }
    const b = this.#ctx!.createBuffer(2, n, sr), L = b.getChannelData(0), R = b.getChannelData(1);
    for (const c of chunks) {
      const off = Math.round((c.t - start) * sr);
      if (off >= n) break;
      L.set(c.L.subarray(0, n - off), off);
      R.set(c.R.subarray(0, n - off), off);
    }
    lp.layers.push(b);
    lp.t0 = start;
    lp.len = n / sr;
    this.#startLoop(true);
  }

  #finishOverdub() {
    const lp = this.#loop, r = lp.rec;
    lp.rec = null;
    if (!r) return;
    this.#cap!.off();
    const b = this.#ctx!.createBuffer(2, r.buf![0].length, this.#ctx!.sampleRate);
    b.getChannelData(0).set(r.buf![0]);
    b.getChannelData(1).set(r.buf![1]);
    lp.layers.push(b);
    if (this.ui.playing) this.#playLayer(b);
    this.#syncLoop();
    this.toast('COUCHE ' + lp.layers.length);
  }

  #playLayer(b: AudioBuffer) {
    const lp = this.#loop, s = this.#ctx!.createBufferSource();
    s.buffer = b;
    s.loop = true;
    s.connect(this.#A.loopBus);
    const t = this.#now, off = (((t - lp.t0) % lp.len) + lp.len) % lp.len;
    s.start(t, off);
    lp.srcs.push(s);
  }

  #startLoop(keepPhase = false) {
    const lp = this.#loop;
    if (!lp.layers.length) return;
    this.#stopSources();
    if (!keepPhase) lp.t0 = this.#now;
    lp.layers.forEach((b) => this.#playLayer(b));
    this.#syncLoop();
  }

  #stopSources() { this.#loop.srcs.forEach((s) => { try { s.stop(); } catch { /* finie */ } }); this.#loop.srcs = []; }

  playPress() {
    this.initAudio();
    const lp = this.#loop;
    if (lp.rec?.first) { this.#stopFirst(); return; }
    if (this.ui.playing) {
      this.#stopSources();
      if (lp.rec) { lp.rec = null; this.#cap?.off(); }
      this.#syncLoop();
      this.toast('■ STOP');
    } else if (lp.layers.length) { this.#startLoop(); this.toast('▶ LECTURE'); }
    else this.toast('LOOPER VIDE');
  }

  undoPress() {
    const lp = this.#loop;
    if (lp.rec) { lp.rec = null; this.#cap?.off(); this.toast('ANNULÉ'); this.#syncLoop(); return; }
    if (!lp.layers.length) return;
    lp.layers.pop();
    const s = lp.srcs.pop();
    try { s?.stop(); } catch { /* finie */ }
    if (!lp.layers.length) this.#stopSources();
    this.#syncLoop();
    this.toast('COUCHES : ' + lp.layers.length);
  }

  clearLoop() {
    if (this.#loop.rec) this.#cap?.off();
    this.#loop.rec = null;
    this.#stopSources();
    this.#loop.layers = [];
    this.#syncLoop();
    this.toast('LOOPER EFFACÉ');
  }

  // ---------- MIDI ----------
  #midiSend(st: number, d1: number, d2: number, t: number) {
    if (!this.#midiOutPort || !this.#ctx) return;
    try {
      this.#midiOutPort.send([st, d1 & 127, Math.round(Math.min(127, Math.max(0, d2)))], performance.now() + Math.max(0, t - this.#now) * 1000);
    } catch { /* port débranché */ }
  }

  async enableMidi() {
    if (!navigator.requestMIDIAccess) { this.toast('PAS DE WEB MIDI'); return; }
    try { this.#midi = await navigator.requestMIDIAccess(); } catch { this.toast('MIDI REFUSÉ'); return; }
    const refresh = () => {
      const m = this.#midi!;
      this.ui.midiOutputs = [...m.outputs.values()].map((p) => ({ id: p.id, name: p.name ?? p.id }));
      this.ui.midiInputs = [...m.inputs.values()].map((p) => ({ id: p.id, name: p.name ?? p.id }));
      m.inputs.forEach((p) => (p.onmidimessage = (ev) => { if (!this.ui.midiIn || this.ui.midiIn === p.id) this.#onMidiIn(ev.data); }));
    };
    this.#midi.onstatechange = refresh;
    refresh();
    this.ui.midiEnabled = true;
    this.toast('MIDI ACTIF');
  }

  setMidiOut(id: string) {
    this.ui.midiOut = id;
    this.#midiOutPort = id && this.#midi ? this.#midi.outputs.get(id) ?? null : null;
    this.toast(this.#midiOutPort ? 'MIDI → ' + (this.#midiOutPort.name ?? '').slice(0, 12) : 'MIDI OUT OFF');
  }

  #onMidiIn(d: Uint8Array) {
    this.initAudio();
    const st = d[0] & 0xf0, n = d[1], v = d[2];
    const port = this.#midiOutPort;
    this.#midiOutPort = null; // pas d'écho vers la sortie
    if (st === 0x90 && v > 0) {
      this.#midiInVoices.get(n)?.stop();
      this.#midiInVoices.set(n, this.#noteOn(n, v / 127));
      this.ui.label = noteName(n, this.settings.notation) + (Math.floor(n / 12) - 1);
      this.ui.sub = 'MIDI in';
    } else if (st === 0x80 || (st === 0x90 && v === 0)) {
      this.#midiInVoices.get(n)?.stop();
      this.#midiInVoices.delete(n);
    }
    this.#midiOutPort = port;
  }

  // ---------- Accès pour les tests et l'écran ----------
  get loopInfo() { return { layers: this.#loop.layers, t0: this.#loop.t0, len: this.#loop.len, sampleRate: this.#ctx?.sampleRate ?? 0 }; }
  get audioContext() { return this.#ctx; }
  get masterNode() { return this.#A.master as AudioNode | undefined; }
  get vocoderPending() { return !!this.#vocPending; }
  sound = $derived(SOUNDS[this.settings.sound]);
}

function driveCurve(k: number) {
  const n = 2048, c = new Float32Array(n);
  for (let i = 0; i < n; i++) { const x = (i / (n - 1)) * 2 - 1; c[i] = Math.tanh(k * x) / Math.tanh(k); }
  return c;
}

export { MODES, SCALES, SOUNDS, KITS, GENRES, REPEATS, FX_NAMES };
