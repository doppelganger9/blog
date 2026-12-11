import { describe, expect, it } from 'vitest';
import { computeMinutesToRead } from './minutesToRead.js';

describe('computeMinutesToRead', () => {
  it('rounds the number of words to minutes at 180 words per minute', () => {
    expect(computeMinutesToRead(900)).toBe('about 5 min read');
    expect(computeMinutesToRead(450)).toBe('about 3 min read');
  });
  it('says less than a minute below half a minute of reading', () => {
    expect(computeMinutesToRead(80)).toBe('less than a min read');
    expect(computeMinutesToRead()).toBe('less than a min read');
  });
  it('speaks French for French posts', () => {
    expect(computeMinutesToRead(900, 180, 'fr')).toBe('environ 5 min de lecture');
    expect(computeMinutesToRead(10, 180, 'fr')).toBe("moins d'une minute");
  });
  it('uses the given reading speed', () => {
    expect(computeMinutesToRead(900, 300)).toBe('about 3 min read');
  });
});
