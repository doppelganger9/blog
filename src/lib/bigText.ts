// Font size of the big text page (/playground/bigeditabletext): as big as the box allows.

/** Average width of a character, as a share of the font size (bold sans-serif, digits and capitals). */
export const CHAR_WIDTH_RATIO = 0.62;
export const EMOJI_WIDTH_RATIO = 1.25;

/**
 * The largest font size (px) at which `text` fits on one line in a `width` × `height` box:
 * limited by the height (80 % of it) and by the width the characters need.
 */
export function fitFontSize(width: number, height: number, text: string, ratio = CHAR_WIDTH_RATIO): number {
  // an emoji is wider than a letter: about 1.25 times the font size
  const graphemes = [...new Intl.Segmenter(undefined, { granularity: 'grapheme' }).segment(text)].map((s) => s.segment);
  const units = graphemes.reduce((sum, g) => sum + (/\p{Extended_Pictographic}/u.test(g) ? EMOJI_WIDTH_RATIO : ratio), 0) || ratio;
  const byHeight = height * 0.8;
  const byWidth = width / units;
  return Math.max(8, Math.floor(Math.min(byHeight, byWidth)));
}
