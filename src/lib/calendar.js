// Jours fériés, vacances scolaires et encodage du « CRA » partageable du playground calendrier.

/** 'YYYY-MM-DD' d'une date locale. */
export const isoDay = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Dimanche de Pâques (algorithme de Meeus/Jones/Butcher). */
export function easter(year) {
  const a = year % 19, b = Math.floor(year / 100), c = year % 100;
  const d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4), k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return new Date(year, month - 1, day);
}

/** Les 11 jours fériés légaux de métropole (article L3133-1 du Code du travail) : { 'YYYY-MM-DD': nom }. */
export function publicHolidays(year) {
  const e = easter(year);
  const list = [
    [new Date(year, 0, 1), "Jour de l'an"],
    [addDays(e, 1), 'Lundi de Pâques'],
    [new Date(year, 4, 1), 'Fête du Travail'],
    [new Date(year, 4, 8), 'Victoire 1945'],
    [addDays(e, 39), 'Ascension'],
    [addDays(e, 50), 'Lundi de Pentecôte'],
    [new Date(year, 6, 14), 'Fête nationale'],
    [new Date(year, 7, 15), 'Assomption'],
    [new Date(year, 10, 1), 'Toussaint'],
    [new Date(year, 10, 11), 'Armistice 1918'],
    [new Date(year, 11, 25), 'Noël'],
  ];
  return Object.fromEntries(list.map(([d, name]) => [isoDay(d), name]));
}

/** Source officielle : jeu de données « Calendrier scolaire » du ministère de l'Éducation nationale. */
export const SCHOOL_HOLIDAYS_API =
  'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records';

/** Date locale (Europe/Paris) d'un horodatage ISO de l'API, en 'YYYY-MM-DD'. */
const parisDay = (iso) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });

/**
 * Vacances scolaires des zones A, B et C qui chevauchent [from, to] (dates 'YYYY-MM-DD').
 * Renvoie [{ zone: 'A', name, start, end }] avec start = 1er jour de vacances et end = jour de reprise (exclu).
 */
export async function fetchSchoolHolidays(from, to, fetchFn = fetch) {
  const params = new URLSearchParams({
    select: 'zones,description,start_date,end_date',
    where: `end_date >= date'${from}' and start_date <= date'${to}' and zones in ("Zone A","Zone B","Zone C") and population != "Enseignants"`,
    group_by: 'zones,description,start_date,end_date',
    limit: '100',
  });
  const res = await fetchFn(`${SCHOOL_HOLIDAYS_API}?${params}`, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { results = [] } = await res.json();
  const seen = new Set();
  return results
    .map((r) => ({
      zone: r.zones.replace('Zone ', ''),
      name: r.description,
      start: parisDay(r.start_date),
      end: parisDay(r.end_date),
    }))
    .filter((h) => {
      const key = `${h.zone}|${h.start}|${h.end}`;
      return !seen.has(key) && seen.add(key);
    });
}

/** États d'une journée, avec leur code d'une lettre dans les liens partagés. */
export const STATES = {
  site: { code: 's', label: 'Sur site', short: 'Site' },
  remote: { code: 't', label: 'Télétravail', short: 'TT' },
  off: { code: 'a', label: 'Absent', short: 'Abs.' },
};
const BY_CODE = Object.fromEntries(Object.entries(STATES).map(([k, v]) => [v.code, k]));

/** Jours du mois `month` ('YYYY-MM'). */
export function daysOfMonth(month) {
  const [y, m] = month.split('-').map(Number);
  const n = new Date(y, m, 0).getDate();
  return Array.from({ length: n }, (_, i) => new Date(y, m - 1, i + 1));
}

/** Encode les états d'un mois en une lettre par jour ('.' = non renseigné). */
export const encodeMonth = (month, days) =>
  daysOfMonth(month).map((d) => STATES[days[isoDay(d)]]?.code ?? '.').join('').replace(/\.+$/, '');

/** Inverse de encodeMonth. */
export function decodeMonth(month, encoded = '') {
  const days = {};
  const holidays = publicHolidays(Number(month.slice(0, 4)));
  daysOfMonth(month).forEach((d, i) => {
    const state = BY_CODE[encoded[i]];
    const workable = d.getDay() !== 0 && d.getDay() !== 6 && !holidays[isoDay(d)];
    if (state && workable) days[isoDay(d)] = state;
  });
  return days;
}

/** Statistiques du mois : jours ouvrés, absences, présence sur site / en télétravail. */
export function monthStats(month, days) {
  const holidays = publicHolidays(Number(month.slice(0, 4)));
  const stats = { workable: 0, off: 0, site: 0, remote: 0, unset: 0, worked: 0 };
  for (const d of daysOfMonth(month)) {
    const key = isoDay(d);
    if (d.getDay() === 0 || d.getDay() === 6 || holidays[key]) continue;
    stats.workable++;
    const s = days[key];
    if (s === 'off') stats.off++;
    else if (s === 'site') stats.site++;
    else if (s === 'remote') stats.remote++;
    else stats.unset++;
  }
  stats.worked = stats.workable - stats.off;
  return stats;
}
