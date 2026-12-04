// Logic of the progressive metronome (/playground/poupoulse): which beat is played, when the
// tempo goes up. Kept out of the component to be unit-tested.

export interface MetronomeSettings {
  beatsPerMeasure: number;
  /** BPM added every `measuresPerStep` measures (0: constant tempo) */
  step: number;
  measuresPerStep: number;
  /** the tempo stops going up there */
  maxBpm: number;
}

export interface MetronomeState {
  bpm: number;
  /** index of the next beat to play in the measure, 0 = downbeat */
  beat: number;
  /** measures completed since the start */
  measures: number;
}

export type BeatKind = 'accent' | 'normal';

/** Milliseconds between two beats. */
export const beatInterval = (bpm: number) => 60_000 / bpm;

export const kindOfBeat = (beat: number): BeatKind => (beat === 0 ? 'accent' : 'normal');

/**
 * The beat about to be played, and the state after it: at the end of a measure, the tempo goes
 * up by `step` every `measuresPerStep` measures, up to `maxBpm`.
 */
export function playBeat(state: MetronomeState, settings: MetronomeSettings): { played: { beat: number; kind: BeatKind; bpm: number }; next: MetronomeState } {
  const beatsPerMeasure = Math.max(1, Math.floor(settings.beatsPerMeasure));
  const beat = state.beat % beatsPerMeasure;
  const played = { beat, kind: kindOfBeat(beat), bpm: state.bpm };
  const nextBeat = (beat + 1) % beatsPerMeasure;
  let { bpm, measures } = state;
  if (nextBeat === 0) {
    measures += 1;
    if (settings.step > 0 && settings.measuresPerStep > 0 && measures % settings.measuresPerStep === 0) {
      bpm = Math.min(bpm + settings.step, Math.max(settings.maxBpm, state.bpm));
    }
  }
  return { played, next: { bpm, beat: nextBeat, measures } };
}
