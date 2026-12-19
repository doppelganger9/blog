// ChordPoche — réglages persistants (localStorage) et listes de choix.
import type { HarmonySettings } from './theory.ts';

export const MODES = [
  { id: 'play', name: 'JOUER' },
  { id: 'strum', name: 'STRUM' },
  { id: 'arp', name: 'ARPÈGE' },
  { id: 'repeat', name: 'RÉPÉT.' },
  { id: 'lead', name: 'MÉLODIE' },
  { id: 'drone', name: 'DRONE' },
  { id: 'drums', name: 'BATTERIE' },
  { id: 'ear', name: 'ÉCOUTE' },
] as const;
export type ModeId = (typeof MODES)[number]['id'];

export const REPEATS = [
  { name: 'Croches', p: 'x.x.x.x.x.x.x.x.' },
  { name: 'Doubles', p: 'xxxxxxxxxxxxxxxx' },
  { name: 'Tresillo 3‑3‑2', p: 'x..x..x.x..x..x.' },
  { name: 'Pop syncopé', p: 'x..x..x...x.x...' },
  { name: 'Contretemps', p: '..x...x...x...x.' },
  { name: 'Galop', p: 'x.xxx.xxx.xxx.xx' },
];

export const THEMES = [
  { id: 'foret', name: 'Vert forêt' },
  { id: 'noir', name: 'Noir' },
  { id: 'argent', name: 'Argent' },
  { id: 'creme', name: 'Crème rétro' },
  { id: 'cosmos', name: 'Bleu cosmique' },
];

export const FX_NAMES = {
  reverb: 'Réverb', delay: 'Delay', chorus: 'Chorus', drive: 'Drive', filter: 'Filtre', tremolo: 'Trémolo', tape: 'Tape',
} as const;
export type FxId = keyof typeof FX_NAMES;
export type FxSettings = Record<FxId, { on: boolean; amt: number }>;

export interface Settings extends HarmonySettings {
  mode: number;
  sound: number;
  bpm: number;
  arp: 'up' | 'down' | 'updown' | 'random' | 'pinky';
  arpRate: number;
  arpOct: number;
  strum: number;
  repeat: number;
  kit: number;
  genre: number;
  variation: number;
  volume: number;
  theme: string;
  wheel: string;
  localOff: boolean;
  fx: FxSettings;
}

export const DEFAULTS: Settings = {
  key: 0, scale: 0, notation: 'fr', octave: 0, inversion: 'auto', bass: 'root1',
  mode: 0, sound: 0, bpm: 96, arp: 'up', arpRate: 2, arpOct: 2, strum: 32, repeat: 0,
  kit: 0, genre: 0, variation: 0, volume: 0.75, theme: 'foret', wheel: 'volume', localOff: false,
  fx: {
    reverb: { on: true, amt: 0.35 }, delay: { on: false, amt: 0.35 }, chorus: { on: false, amt: 0.45 },
    drive: { on: false, amt: 0.3 }, filter: { on: false, amt: 0.65 }, tremolo: { on: false, amt: 0.4 }, tape: { on: false, amt: 0.4 },
  },
};

const STORAGE_KEY = 'playground-chordpoche';

export function loadSettings(): Settings {
  const fresh = structuredClone(DEFAULTS);
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
    if (saved) return { ...fresh, ...saved, fx: { ...fresh.fx, ...(saved.fx ?? {}) } };
  } catch { /* navigation privée, JSON abîmé… */ }
  return fresh;
}

let saveTimer: ReturnType<typeof setTimeout>;
export function saveSettings(s: Settings) {
  clearTimeout(saveTimer);
  const json = JSON.stringify(s);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(STORAGE_KEY, json); } catch { /* quota, navigation privée */ }
  }, 250);
}
