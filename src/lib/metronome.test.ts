import { describe, expect, it } from 'vitest';
import { beatInterval, kindOfBeat, playBeat, type MetronomeSettings, type MetronomeState } from './metronome.ts';

const settings: MetronomeSettings = { beatsPerMeasure: 4, step: 5, measuresPerStep: 2, maxBpm: 200 };
const start: MetronomeState = { bpm: 80, beat: 0, measures: 0 };

/** Plays `count` beats from `state`, returning what was played and the final state. */
function run(count: number, state = start, s = settings) {
  const played = [];
  for (let i = 0; i < count; i++) {
    const result = playBeat(state, s);
    played.push(result.played);
    state = result.next;
  }
  return { played, state };
}

describe('beatInterval', () => {
  it('gives the milliseconds between two beats', () => {
    expect(beatInterval(60)).toBe(1000);
    expect(beatInterval(120)).toBe(500);
    expect(beatInterval(240)).toBe(250);
  });
});

describe('playBeat', () => {
  it('accents the first beat of each measure only (POU-3)', () => {
    expect(run(8).played.map((p) => p.kind)).toEqual(['accent', 'normal', 'normal', 'normal', 'accent', 'normal', 'normal', 'normal']);
    expect(run(6, start, { ...settings, beatsPerMeasure: 3 }).played.map((p) => p.beat)).toEqual([0, 1, 2, 0, 1, 2]);
  });
  it('counts the measures', () => {
    expect(run(4).state.measures).toBe(1);
    expect(run(9).state).toMatchObject({ measures: 2, beat: 1 });
  });
  it('goes up by the step every N measures, applied from the next beat (POU-1)', () => {
    const { played, state } = run(17);
    expect(played.slice(0, 8).every((p) => p.bpm === 80)).toBe(true);
    expect(played[8].bpm).toBe(85); // first beat of measure 3
    expect(played[16].bpm).toBe(90);
    expect(state.bpm).toBe(90);
  });
  it('stops going up at the maximum tempo (POU-4)', () => {
    expect(run(400, start, { ...settings, maxBpm: 100 }).state.bpm).toBe(100);
  });
  it('keeps a constant tempo with no step', () => {
    expect(run(40, start, { ...settings, step: 0 }).state.bpm).toBe(80);
    expect(run(40, start, { ...settings, measuresPerStep: 0 }).state.bpm).toBe(80);
  });
  it('never lowers a tempo already above the maximum', () => {
    expect(run(8, { ...start, bpm: 150 }, { ...settings, maxBpm: 120 }).state.bpm).toBe(150);
  });
  it('treats a measure of less than one beat as one beat', () => {
    expect(run(3, start, { ...settings, beatsPerMeasure: 0 }).played.map((p) => p.kind)).toEqual(['accent', 'accent', 'accent']);
  });
});

describe('kindOfBeat', () => {
  it('is the accent on the downbeat', () => {
    expect(kindOfBeat(0)).toBe('accent');
    expect(kindOfBeat(3)).toBe('normal');
  });
});
