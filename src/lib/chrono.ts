// A timer measured with performance.now(): `update()` adds the time spent since the last call,
// up to `duration` (milliseconds, Infinity for a timer without end).

export interface Clock { now(): number }

export class Timer {
  private last_time = 0;
  public duration: number;
  public elapsed: number;
  private perf: Clock;

  constructor({ duration = 5000, elapsed = 0, perf }: { duration?: number; elapsed?: number; perf: Clock }) {
    this.duration = duration;
    this.elapsed = elapsed;
    this.perf = perf;
  }

  changeDuration(): void {
    this.elapsed = 0;
    this.last_time = this.perf.now();
  }

  /** Adds the time spent since the last update; false once the duration is reached. */
  update(): boolean {
    const time = this.perf.now();
    this.elapsed += Math.min(time - this.last_time, this.duration - this.elapsed);
    this.last_time = time;
    return this.elapsed < this.duration;
  }

  start(): void {
    this.last_time = this.perf.now();
    this.update();
  }

  stop(): void {
    // nothing to release: the callers stop calling update()
  }
}

/** "mm:ss" below an hour, "h:mm:ss" above (a tab-counter left running all day). */
export function formatElapsed(elapsed: number): string {
  const totalSeconds = Math.floor(Math.max(elapsed, 0) / 1000);
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  return hours > 0 ? `${hours}:${pad(minutes)}:${pad(seconds)}` : `${pad(minutes)}:${pad(seconds)}`;
}
