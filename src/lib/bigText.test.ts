import { describe, expect, it } from 'vitest';
import { fitFontSize } from './bigText.ts';

describe('fitFontSize', () => {
  it('is limited by the height for short texts', () => {
    expect(fitFontSize(1000, 500, '8')).toBe(400);
  });
  it('is limited by the width for long texts', () => {
    expect(fitFontSize(620, 1000, 'Bonjour !!', 0.62)).toBe(100);
  });
  it('counts an accented letter as one character, and an emoji (even composed) as a wider one', () => {
    expect(fitFontSize(620, 1000, 'éé', 0.62)).toBe(500);
    expect(fitFontSize(1250, 1000, '☕')).toBe(800);
    expect(fitFontSize(1250, 2000, '👍🏽')).toBe(1000);
  });
  it('treats an empty text as one character and never goes below 8 px', () => {
    expect(fitFontSize(1000, 100, '')).toBe(80);
    expect(fitFontSize(10, 10, 'a very long sentence')).toBe(8);
  });
});
