import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, graphemes, parseSettings, settingsHash } from './fallingEmojis.ts';

describe('graphemes', () => {
  it('keeps composed emojis whole and drops spaces', () => {
    expect(graphemes('🎉 👨‍👩‍👧 👍🏽a')).toEqual(['🎉', '👨‍👩‍👧', '👍🏽', 'a']);
  });
});

describe('parseSettings', () => {
  it('uses the default money rain without fragment', () => {
    expect(parseSettings('')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('#')).toEqual(DEFAULT_SETTINGS);
  });
  it('reads just emojis, encoded or not', () => {
    expect(parseSettings('#🎉🎈🍕')).toEqual({ ...DEFAULT_SETTINGS, characters: ['🎉', '🎈', '🍕'] });
    expect(parseSettings(`#${encodeURIComponent('🎂🎁')}`).characters).toEqual(['🎂', '🎁']);
  });
  it('reads emojis, count and speed as parameters', () => {
    expect(parseSettings('#emojis=🌸&count=80&speed=1.5')).toEqual({ characters: ['🌸'], count: 80, speed: 1.5 });
  });
  it('keeps the values in sensible bounds and falls back to the defaults', () => {
    expect(parseSettings('#emojis=🌸&count=99999&speed=50')).toMatchObject({ count: 300, speed: 10 });
    expect(parseSettings('#emojis=🌸&count=0.4&speed=0.01')).toMatchObject({ count: 1, speed: 0.1 });
    expect(parseSettings('#emojis=&count=abc&speed=-1')).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings('#   ')).toEqual(DEFAULT_SETTINGS);
  });
});

describe('settingsHash', () => {
  it('writes just the emojis when count and speed are the default ones', () => {
    expect(settingsHash({ ...DEFAULT_SETTINGS, characters: ['🎉', '🎈'] })).toBe(`#${encodeURIComponent('🎉🎈')}`);
  });
  it('writes the parameters otherwise, and reads back the same settings', () => {
    const settings = { characters: ['🌸', '👍🏽'], count: 120, speed: 2 };
    expect(parseSettings(settingsHash(settings))).toEqual(settings);
  });
});
