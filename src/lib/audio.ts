// Short sounds (gongs, whistles) played with the Web Audio API, and animation loops that stop.
//
// TR-3: browsers create an AudioContext "suspended" until a user gesture, so a context made when
// the page loads stays silent on the first start under Chrome and Safari. `unlock()` is called
// from the click that starts a timer, and `play()` resumes the context if it is still suspended.
// TR-4: `animationLoop()` returns a stop function, called when the page is left; `close()`
// releases the audio device.

export interface AudioContextLike {
  readonly state: string;
  readonly destination: unknown;
  resume(): Promise<void>;
  close(): Promise<void>;
  decodeAudioData(data: ArrayBuffer): Promise<unknown>;
  createBufferSource(): { buffer: unknown; connect(destination: unknown): unknown; start(when?: number): void };
}

type Fetch = (url: string) => Promise<{ arrayBuffer(): Promise<ArrayBuffer> }>;

export class SoundBank<Name extends string> {
  private context: AudioContextLike | undefined;
  private buffers = new Map<Name, unknown>();
  private closed = false;

  constructor(
    private readonly sounds: Record<Name, string>,
    private readonly createContext: () => AudioContextLike = () => new AudioContext(),
    private readonly fetchFile: Fetch = (url) => fetch(url),
  ) {}

  private get audio(): AudioContextLike {
    this.context ??= this.createContext();
    return this.context;
  }

  /** Downloads and decodes every sound (a suspended context can decode). */
  async load(): Promise<void> {
    await Promise.all(
      (Object.entries(this.sounds) as [Name, string][]).map(async ([name, url]) => {
        const data = await (await this.fetchFile(url)).arrayBuffer();
        if (!this.closed) this.buffers.set(name, await this.audio.decodeAudioData(data));
      }),
    );
  }

  /** To call from a click or a key press: lets the context play. */
  async unlock(): Promise<void> {
    if (this.closed) return;
    if (this.audio.state === 'suspended') await this.audio.resume();
  }

  /** Plays a loaded sound now; false when it is not loaded, or after `close()`. */
  play(name: Name): boolean {
    const buffer = this.buffers.get(name);
    if (this.closed || !buffer) return false;
    if (this.audio.state === 'suspended') void this.audio.resume();
    const source = this.audio.createBufferSource();
    source.buffer = buffer;
    source.connect(this.audio.destination);
    source.start(0);
    return true;
  }

  /** Silences the bank for good, when the page is left. */
  close(): void {
    this.closed = true;
    if (this.context && this.context.state !== 'closed') void this.context.close();
  }
}

export interface FrameScheduler {
  request(callback: () => void): number;
  cancel(handle: number): void;
}

const browserFrames: FrameScheduler = {
  request: (callback) => requestAnimationFrame(callback),
  cancel: (handle) => cancelAnimationFrame(handle),
};

/**
 * Calls `step` on every animation frame while it returns true, then `done` once.
 * The returned function stops the loop: neither `step` nor `done` is called afterwards.
 */
export function animationLoop(step: () => boolean, done?: () => void, frames: FrameScheduler = browserFrames): () => void {
  let handle: number | undefined;
  let stopped = false;
  const run = () => {
    if (stopped) return;
    if (step()) handle = frames.request(run);
    else done?.();
  };
  run();
  return () => {
    stopped = true;
    if (handle !== undefined) frames.cancel(handle);
  };
}
