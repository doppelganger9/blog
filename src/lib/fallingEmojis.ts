// Settings of the falling emojis page (/playground/falling-emojis), read from the URL fragment:
// `#🎉🎈🍕` (just emojis) or `#emojis=🎉🎈&count=80&speed=1.5`.

export interface FallingSettings {
  characters: string[];
  count: number;
  speed: number;
}

export const DEFAULT_SETTINGS: FallingSettings = { characters: ['💎', '💵', '💶', '💰', '💷', '💴'], count: 50, speed: 1 };
const MAX_COUNT = 300;

/** The user-perceived characters of a text: a family or a skin tone emoji stays one character. */
export function graphemes(text: string): string[] {
  const segmenter = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  return [...segmenter.segment(text)].map((s) => s.segment).filter((s) => s.trim() !== '');
}

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function parseSettings(hash: string): FallingSettings {
  const fragment = decodeURIComponent(hash.replace(/^#/, ''));
  if (!fragment) return { ...DEFAULT_SETTINGS };
  if (!fragment.includes('=')) {
    const characters = graphemes(fragment);
    return { ...DEFAULT_SETTINGS, characters: characters.length ? characters : DEFAULT_SETTINGS.characters };
  }
  const params = new URLSearchParams(fragment);
  const characters = graphemes(params.get('emojis') ?? '');
  const count = Number(params.get('count'));
  const speed = Number(params.get('speed'));
  return {
    characters: characters.length ? characters : DEFAULT_SETTINGS.characters,
    count: Number.isFinite(count) && count > 0 ? clamp(Math.round(count), 1, MAX_COUNT) : DEFAULT_SETTINGS.count,
    speed: Number.isFinite(speed) && speed > 0 ? clamp(speed, 0.1, 10) : DEFAULT_SETTINGS.speed,
  };
}

/** The fragment of a shareable link: just the emojis when the rest is the default. */
export function settingsHash(settings: FallingSettings): string {
  const emojis = settings.characters.join('');
  if (settings.count === DEFAULT_SETTINGS.count && settings.speed === DEFAULT_SETTINGS.speed) return `#${encodeURIComponent(emojis)}`;
  return `#${new URLSearchParams({ emojis, count: String(settings.count), speed: String(settings.speed) })}`;
}
