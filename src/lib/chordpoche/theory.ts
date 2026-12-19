// ChordPoche — théorie : gammes, accords diatoniques, couleurs du joystick, noms d'accords et voicings.
// Module pur (pas d'audio, pas de Svelte) : tout dépend des réglages passés en paramètre.

export const NOTE_EN = ['C', 'C♯', 'D', 'E♭', 'E', 'F', 'F♯', 'G', 'A♭', 'A', 'B♭', 'B'];
export const NOTE_FR = ['Do', 'Do♯', 'Ré', 'Mi♭', 'Mi', 'Fa', 'Fa♯', 'Sol', 'La♭', 'La', 'Si♭', 'Si'];
export const ROMAN = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII'];

export const SCALES = [
  { name: 'Majeur', s: [0, 2, 4, 5, 7, 9, 11] },
  { name: 'Mineur naturel', s: [0, 2, 3, 5, 7, 8, 10] },
  { name: 'Mineur harmonique', s: [0, 2, 3, 5, 7, 8, 11] },
  { name: 'Mineur mélodique', s: [0, 2, 3, 5, 7, 9, 11] },
  { name: 'Dorien', s: [0, 2, 3, 5, 7, 9, 10] },
  { name: 'Mixolydien', s: [0, 2, 4, 5, 7, 9, 10] },
  { name: 'Lydien', s: [0, 2, 4, 6, 7, 9, 11] },
  { name: 'Phrygien', s: [0, 1, 3, 5, 7, 8, 10] },
  { name: 'Locrien', s: [0, 1, 3, 5, 6, 8, 10] },
  { name: 'Double harmonique', s: [0, 1, 4, 5, 7, 8, 11] },
];

export type JoyDir = 'C' | 'N' | 'NE' | 'E' | 'SE' | 'S' | 'SW' | 'W' | 'NW';
/** Les 9 positions du joystick (y vers le bas, comme à l'écran) et la couleur d'accord de chacune. */
export const JOY: Record<JoyDir, { x: number; y: number; lbl: string }> = {
  C: { x: 0, y: 0, lbl: '' },
  N: { x: 0, y: -1, lbl: '7' },
  NE: { x: 1, y: -1, lbl: '9' },
  E: { x: 1, y: 0, lbl: 'sus4' },
  SE: { x: 1, y: 1, lbl: 'add9' },
  S: { x: 0, y: 1, lbl: 'M⇄m' },
  SW: { x: -1, y: 1, lbl: '6' },
  W: { x: -1, y: 0, lbl: 'sus2' },
  NW: { x: -1, y: -1, lbl: '11' },
};
export const dirFromXY = (x: number, y: number): JoyDir =>
  ((Object.keys(JOY) as JoyDir[]).find((k) => JOY[k].x === x && JOY[k].y === y) ?? 'C');

export interface HarmonySettings {
  key: number;
  scale: number;
  notation: 'en' | 'fr';
  octave: number;
  inversion: 'auto' | '0' | '1' | '2' | '3';
  bass: 'none' | 'root1' | 'root2' | 'fifth';
}

export interface Chord {
  /** demi-tons de la fondamentale au-dessus de la tonique */
  root: number;
  rootPc: number;
  /** intervalles depuis la fondamentale ; ≥ 12 pour les extensions (9, 11, 13) */
  ints: number[];
}

export const noteName = (pc: number, notation: 'en' | 'fr') =>
  (notation === 'fr' ? NOTE_FR : NOTE_EN)[((pc % 12) + 12) % 12];

export function scaleSemi(scale: number, i: number) {
  const sc = SCALES[scale].s;
  return sc[((i % 7) + 7) % 7] + 12 * Math.floor(i / 7);
}

/** Accord diatonique du degré `deg` (0 à 6), coloré par la position du joystick. */
export function buildChord(h: HarmonySettings, deg: number, joy: JoyDir = 'C'): Chord {
  const r = scaleSemi(h.scale, deg);
  const iv = (k: number) => scaleSemi(h.scale, deg + k) - r;
  let ints: number[];
  switch (joy) {
    case 'N': ints = [0, iv(2), iv(4), iv(6)]; break;
    case 'NE': ints = [0, iv(2), iv(4), iv(6), iv(8)]; break;
    case 'NW': ints = [0, iv(4), iv(6), iv(8), iv(10)]; break; // 11e sans tierce, le voicing usuel
    case 'E': ints = [0, iv(3), iv(4)]; break;
    case 'W': ints = [0, iv(1), iv(4)]; break;
    case 'SE': ints = [0, iv(2), iv(4), iv(8)]; break;
    case 'SW': ints = [0, iv(2), iv(4), iv(5)]; break;
    case 'S': {
      let t = iv(2), f = iv(4);
      t = t === 4 ? 3 : 4;
      if (f === 6 && t === 4) f = 7;
      if (f === 8 && t === 3) f = 7;
      ints = [0, t, f];
      break;
    }
    default: ints = [0, iv(2), iv(4)];
  }
  return { root: r, rootPc: (h.key + r) % 12, ints };
}

/** Suffixe d'accord (m, 7, maj9, sus4, m7♭5…) déduit des intervalles. */
export function chordSuffix(ints: number[]): string {
  const C = new Set(ints.filter((i) => i < 12).map((i) => i % 12));
  const E = new Set(ints.filter((i) => i >= 12).map((i) => i - 12));
  const third = C.has(4) ? 4 : C.has(3) ? 3 : null;
  let sus = '';
  if (third === null) sus = C.has(5) ? 'sus4' : C.has(2) ? 'sus2' : C.has(1) ? 'sus♭2' : C.has(6) && C.has(7) ? 'sus♯4' : '';
  const fifth = C.has(7) ? 7 : C.has(6) && third !== null ? 6 : C.has(8) && third === 4 ? 8 : 7;
  const seventh = C.has(11) ? 11 : C.has(10) ? 10 : C.has(9) && third === 3 && fifth === 6 ? 9 : null;
  const six = C.has(9) && seventh !== 9;
  const ext = E.has(9) ? '13' : E.has(5) ? '11' : E.has(6) ? '♯11' : E.has(2) ? '9' : E.has(1) ? '♭9' : null;
  if (third === 3 && fifth === 6) return seventh === 9 ? 'dim7' : seventh === 10 ? 'm7♭5' : 'dim';
  if (third === 4 && fifth === 8) return seventh === 10 ? '+7' : seventh === 11 ? '+maj7' : 'aug';
  const m = third === 3 ? 'm' : '';
  let s: string;
  if (seventh) {
    if (ext === '♯11') s = (seventh === 11 ? m + 'maj7' : m + '7') + '♯11';
    else if (ext && ext !== '♭9') s = seventh === 11 ? m + 'maj' + ext : m + ext;
    else s = (seventh === 11 ? (m ? 'm(maj7)' : 'maj7') : m + '7') + (ext ? '(' + ext + ')' : '');
  } else if (six) s = m + '6' + (ext === '9' ? '/9' : '');
  else if (ext) s = m + 'add' + ext;
  else s = m;
  if (third === 4 && fifth === 6) s += '♭5';
  if (third === null && !sus && !seventh && !ext) return '5';
  return s + sus;
}

export const chordName = (h: HarmonySettings, ch: Chord) => noteName(ch.rootPc, h.notation) + chordSuffix(ch.ints);

/** Note MIDI de la tonique, rapprochée du do central. */
export const baseMidi = (h: HarmonySettings) => 60 + h.key - (h.key > 6 ? 12 : 0) + 12 * h.octave;

function invert(notes: number[], k: number) {
  const n = [...notes].sort((a, b) => a - b);
  for (let i = 0; i < k; i++) n.push(n.shift()! + 12);
  return n;
}

/** Notes MIDI de l'accord (renversement choisi, ou « auto » au plus près du centre) et de la basse. */
export function voiceChord(h: HarmonySettings, ch: Chord): { notes: number[]; bass: number[] } {
  const root = baseMidi(h) + ch.root;
  let notes = ch.ints.map((i) => root + i);
  if (h.inversion === 'auto') {
    const target = 62 + 12 * h.octave;
    let best = notes, bestScore = Infinity;
    for (let k = 0; k < notes.length; k++) {
      for (const shift of [-12, 0]) {
        const c = invert(notes, k).map((n) => n + shift);
        const mean = c.reduce((a, b) => a + b, 0) / c.length;
        const score = Math.abs(mean - target) + (c[c.length - 1] - c[0]) * 0.05;
        if (score < bestScore) { bestScore = score; best = c; }
      }
    }
    notes = best;
  } else notes = invert(notes, Math.min(+h.inversion, notes.length - 1));
  const bass: number[] = [];
  if (h.bass !== 'none') {
    let b = ch.rootPc + 36 + 12 * h.octave + (h.bass === 'root1' ? 12 : 0);
    while (b >= notes[0] - 2) b -= 12;
    while (b < 24) b += 12;
    bass.push(b);
    if (h.bass === 'fifth') bass.push(b + 7);
  }
  return { notes, bass };
}
