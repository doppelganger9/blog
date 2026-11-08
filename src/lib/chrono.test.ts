import { describe, expect, it } from 'vitest';
import { Timer, formatElapsed } from './chrono.ts';

const fakeClock = (start = 0) => {
  let now = start;
  return { now: () => now, advance: (ms: number) => { now += ms; } };
};

describe('Timer', () => {
  it('measures the time between updates', () => {
    const clock = fakeClock(1000);
    const timer = new Timer({ duration: 10_000, perf: clock });
    timer.start();
    expect(timer.elapsed).toBe(0);
    clock.advance(1500);
    expect(timer.update()).toBe(true);
    expect(timer.elapsed).toBe(1500);
  });

  it('stops at its duration and says so', () => {
    const clock = fakeClock();
    const timer = new Timer({ duration: 2000, perf: clock });
    timer.start();
    clock.advance(5000);
    expect(timer.update()).toBe(false);
    expect(timer.elapsed).toBe(2000);
  });

  it('runs without end with an infinite duration', () => {
    const clock = fakeClock();
    const timer = new Timer({ duration: Infinity, perf: clock });
    timer.start();
    clock.advance(3 * 3600 * 1000);
    expect(timer.update()).toBe(true);
    expect(timer.elapsed).toBe(3 * 3600 * 1000);
  });

  it('resumes after a pause without counting the paused time', () => {
    const clock = fakeClock();
    const timer = new Timer({ duration: Infinity, perf: clock });
    timer.start();
    clock.advance(1000);
    timer.update();
    timer.stop();
    clock.advance(60_000); // paused
    timer.start();
    clock.advance(500);
    timer.update();
    expect(timer.elapsed).toBe(1500);
  });

  it('starts again from zero after changeDuration', () => {
    const clock = fakeClock();
    const timer = new Timer({ duration: Infinity, elapsed: 4000, perf: clock });
    timer.changeDuration();
    clock.advance(100);
    timer.update();
    expect(timer.elapsed).toBe(100);
  });
});

describe('formatElapsed', () => {
  it('shows minutes and seconds below an hour', () => {
    expect(formatElapsed(0)).toBe('00:00');
    expect(formatElapsed(65_999)).toBe('01:05');
    expect(formatElapsed(59 * 60_000 + 59_000)).toBe('59:59');
  });
  it('adds the hours above an hour (no more stop at 30:00)', () => {
    expect(formatElapsed(3600_000)).toBe('1:00:00');
    expect(formatElapsed(2 * 3600_000 + 5 * 60_000 + 7000)).toBe('2:05:07');
  });
  it('never shows a negative time', () => {
    expect(formatElapsed(-500)).toBe('00:00');
  });
});
