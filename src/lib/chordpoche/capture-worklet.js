// ChordPoche — prise audio pour le looper et le sampler.
// Chargé par engine.svelte.ts via `import workletUrl from "./capture-worklet.js?url&no-inline"` : Vite le publie dans /_app/immutable/.
// Tourne dans le thread audio : chaque paquet est daté avec `currentTime`, l'horloge exacte
// du contexte au premier échantillon du paquet. Le looper peut ainsi caler chaque couche
// à l'échantillon près, sans l'estimation de latence de l'ancien ScriptProcessor.
const PACKET = 1024; // échantillons par message (≈ 21 ms à 48 kHz)

class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.on = false;
    this.reset();
    this.port.onmessage = e => {
      if (e.data.on === true) { this.reset(); this.on = true; }
      if (e.data.on === false) { this.flush(); this.on = false; this.port.postMessage({ done: true }); }
    };
  }
  reset() {
    this.L = new Float32Array(PACKET);
    this.R = new Float32Array(PACKET);
    this.n = 0;
    this.t = 0;
  }
  flush() {
    if (!this.n) return;
    const L = this.L.slice(0, this.n), R = this.R.slice(0, this.n);
    this.port.postMessage({ L, R, t: this.t }, [L.buffer, R.buffer]);
    this.reset();
  }
  process(inputs) {
    if (!this.on) return true;
    const input = inputs[0] || [];
    const l = input[0], r = input[1] || input[0];
    const len = l ? l.length : 128; // sans source active, le bloc est vide : on écrit du silence
    // Au démarrage du contexte, des blocs peuvent ne pas passer par process() : si l'horloge a sauté,
    // on clôt le paquet en cours, pour que chaque paquet reste continu et correctement daté.
    if (this.n && Math.abs(currentTime - (this.t + this.n / sampleRate)) > 0.5 / sampleRate) this.flush();
    let i = 0;
    while (i < len) {
      if (!this.n) this.t = currentTime + i / sampleRate;
      const take = Math.min(len - i, PACKET - this.n);
      if (l) { this.L.set(l.subarray(i, i + take), this.n); this.R.set(r.subarray(i, i + take), this.n); }
      this.n += take; i += take;
      if (this.n === PACKET) this.flush();
    }
    return true;
  }
}

registerProcessor('cp-capture', CaptureProcessor);
