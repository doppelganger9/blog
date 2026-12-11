// Jours fériés, vacances scolaires et encodage du « CRA » partageable du playground calendrier.

/** 'YYYY-MM-DD' d'une date locale. */
export const isoDay = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

const addDays = (d, n) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

/** Départements : [code, nom, zone de vacances scolaires (champ `zones` du calendrier scolaire), zone des jours fériés]. */
const A = 'Zone A', B = 'Zone B', C = 'Zone C', M = 'metropole', AM = 'alsace-moselle';
export const DEPARTMENTS = [
  ['01', 'Ain', A], ['02', 'Aisne', B], ['03', 'Allier', A], ['04', 'Alpes-de-Haute-Provence', B], ['05', 'Hautes-Alpes', B],
  ['06', 'Alpes-Maritimes', B], ['07', 'Ardèche', A], ['08', 'Ardennes', B], ['09', 'Ariège', C], ['10', 'Aube', B],
  ['11', 'Aude', C], ['12', 'Aveyron', C], ['13', 'Bouches-du-Rhône', B], ['14', 'Calvados', B], ['15', 'Cantal', A],
  ['16', 'Charente', A], ['17', 'Charente-Maritime', A], ['18', 'Cher', B], ['19', 'Corrèze', A], ['2A', 'Corse-du-Sud', 'Corse'],
  ['2B', 'Haute-Corse', 'Corse'], ['21', "Côte-d'Or", A], ['22', "Côtes-d'Armor", B], ['23', 'Creuse', A], ['24', 'Dordogne', A],
  ['25', 'Doubs', A], ['26', 'Drôme', A], ['27', 'Eure', B], ['28', 'Eure-et-Loir', B], ['29', 'Finistère', B],
  ['30', 'Gard', C], ['31', 'Haute-Garonne', C], ['32', 'Gers', C], ['33', 'Gironde', A], ['34', 'Hérault', C],
  ['35', 'Ille-et-Vilaine', B], ['36', 'Indre', B], ['37', 'Indre-et-Loire', B], ['38', 'Isère', A], ['39', 'Jura', A],
  ['40', 'Landes', A], ['41', 'Loir-et-Cher', B], ['42', 'Loire', A], ['43', 'Haute-Loire', A], ['44', 'Loire-Atlantique', B],
  ['45', 'Loiret', B], ['46', 'Lot', C], ['47', 'Lot-et-Garonne', A], ['48', 'Lozère', C], ['49', 'Maine-et-Loire', B],
  ['50', 'Manche', B], ['51', 'Marne', B], ['52', 'Haute-Marne', B], ['53', 'Mayenne', B], ['54', 'Meurthe-et-Moselle', B],
  ['55', 'Meuse', B], ['56', 'Morbihan', B], ['57', 'Moselle', B, AM], ['58', 'Nièvre', A], ['59', 'Nord', B],
  ['60', 'Oise', B], ['61', 'Orne', B], ['62', 'Pas-de-Calais', B], ['63', 'Puy-de-Dôme', A], ['64', 'Pyrénées-Atlantiques', A],
  ['65', 'Hautes-Pyrénées', C], ['66', 'Pyrénées-Orientales', C], ['67', 'Bas-Rhin', B, AM], ['68', 'Haut-Rhin', B, AM], ['69', 'Rhône', A],
  ['70', 'Haute-Saône', A], ['71', 'Saône-et-Loire', A], ['72', 'Sarthe', B], ['73', 'Savoie', A], ['74', 'Haute-Savoie', A],
  ['75', 'Paris', C], ['76', 'Seine-Maritime', B], ['77', 'Seine-et-Marne', C], ['78', 'Yvelines', C], ['79', 'Deux-Sèvres', A],
  ['80', 'Somme', B], ['81', 'Tarn', C], ['82', 'Tarn-et-Garonne', C], ['83', 'Var', B], ['84', 'Vaucluse', B],
  ['85', 'Vendée', B], ['86', 'Vienne', A], ['87', 'Haute-Vienne', A], ['88', 'Vosges', B], ['89', 'Yonne', A],
  ['90', 'Territoire de Belfort', A], ['91', 'Essonne', C], ['92', 'Hauts-de-Seine', C], ['93', 'Seine-Saint-Denis', C], ['94', 'Val-de-Marne', C],
  ['95', "Val-d'Oise", C], ['971', 'Guadeloupe', 'Guadeloupe', 'guadeloupe'], ['972', 'Martinique', 'Martinique', 'martinique'],
  ['973', 'Guyane', 'Guyane', 'guyane'], ['974', 'La Réunion', 'La Réunion', 'la-reunion'], ['976', 'Mayotte', 'Mayotte', 'mayotte'],
].map(([code, name, schoolZone, holidayZone = M]) => ({ code, name, schoolZone, holidayZone }));

export const departmentByCode = (code) => DEPARTMENTS.find((d) => d.code === code) ?? DEPARTMENTS.find((d) => d.code === '75');

/** Source officielle des jours fériés : API Etalab « jours fériés » (calendrier.api.gouv.fr). */
export const PUBLIC_HOLIDAYS_API = 'https://calendrier.api.gouv.fr/jours-feries';

/** Jours fériés d'une zone (metropole, alsace-moselle, guadeloupe…) et d'une année : { 'YYYY-MM-DD': nom }. */
export async function fetchPublicHolidays(holidayZone, year, fetchFn = fetch) {
  const res = await fetchFn(`${PUBLIC_HOLIDAYS_API}/${holidayZone}/${year}.json`, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

/** Source officielle : jeu de données « Calendrier scolaire » du ministère de l'Éducation nationale. */
export const SCHOOL_HOLIDAYS_API =
  'https://data.education.gouv.fr/api/explore/v2.1/catalog/datasets/fr-en-calendrier-scolaire/records';

/** Date locale (Europe/Paris) d'un horodatage ISO de l'API, en 'YYYY-MM-DD'. */
const parisDay = (iso) => new Date(iso).toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' });

/**
 * Vacances scolaires d'une zone ('Zone A', 'Corse', 'Guadeloupe'…) qui chevauchent [from, to] (dates 'YYYY-MM-DD').
 * Renvoie [{ name, start, end }] avec start = 1er jour de vacances et end = jour de reprise (exclu).
 */
export async function fetchSchoolHolidays(zone, from, to, fetchFn = fetch) {
  const params = new URLSearchParams({
    select: 'zones,description,start_date,end_date',
    where: `end_date >= date'${from}' and start_date <= date'${to}' and zones = "${zone}" and population != "Enseignants"`,
    group_by: 'zones,description,start_date,end_date',
    limit: '100',
  });
  const res = await fetchFn(`${SCHOOL_HOLIDAYS_API}?${params}`, { headers: { accept: 'application/json' } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const { results = [] } = await res.json();
  const seen = new Set();
  return results
    .map((r) => ({
      name: r.description,
      start: parisDay(r.start_date),
      end: parisDay(r.end_date),
    }))
    .filter((h) => {
      const key = `${h.start}|${h.end}`;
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

/**
 * Une journée vaut 'site' (journée entière) ou 'matin/après-midi' pour deux demi-journées
 * ('site/off', 'remote/' : matin en télétravail, après-midi non renseigné).
 * halves() renvoie [matin, après-midi] (undefined = non renseigné), joinHalves() fait l'inverse.
 */
export const halves = (value) => {
  if (!value) return [undefined, undefined];
  const [am, pm = am] = value.split('/');
  return [am || undefined, pm || undefined];
};
export const joinHalves = (am, pm) => (am === pm ? am : !am && !pm ? undefined : `${am ?? ''}/${pm ?? ''}`);

/** Applique `state` (ou undefined pour effacer) à la journée, au matin ('am') ou à l'après-midi ('pm'). */
export function applyState(value, state, part = 'day') {
  const [am, pm] = halves(value);
  if (part === 'am') return joinHalves(state, pm);
  if (part === 'pm') return joinHalves(am, state);
  return state;
}

const workableDay = (d, holidays) => d.getDay() !== 0 && d.getDay() !== 6 && !holidays[isoDay(d)];

/** Jours du mois `month` ('YYYY-MM'). */
export function daysOfMonth(month) {
  const [y, m] = month.split('-').map(Number);
  const n = new Date(y, m, 0).getDate();
  return Array.from({ length: n }, (_, i) => new Date(y, m - 1, i + 1));
}

/** Encode les états d'un mois : une lettre par jour ('.' = non renseigné), « (xy) » pour deux demi-journées différentes. */
export const encodeMonth = (month, days) =>
  daysOfMonth(month)
    .map((d) => {
      const [am, pm] = halves(days[isoDay(d)]).map((h) => STATES[h]?.code ?? '.');
      return am === pm ? am : `(${am}${pm})`;
    })
    .join('')
    .replace(/\.+$/, '');

/** Inverse de encodeMonth ; `holidays` : jours fériés { 'YYYY-MM-DD': nom }. */
export function decodeMonth(month, encoded = '', holidays = {}) {
  const tokens = encoded.match(/\([^()]{2}\)|[^()]/g) ?? [];
  const days = {};
  daysOfMonth(month).forEach((d, i) => {
    const t = tokens[i] ?? '';
    const [am, pm] = t.length === 4 ? [BY_CODE[t[1]], BY_CODE[t[2]]] : [BY_CODE[t], BY_CODE[t]];
    const value = joinHalves(am, pm);
    if (value && workableDay(d, holidays)) days[isoDay(d)] = value;
  });
  return days;
}

/** Statistiques du mois, en jours (une demi-journée compte 0,5) : jours ouvrés, absences, sur site, télétravail. */
export function monthStats(month, days, holidays = {}) {
  const stats = { workable: 0, off: 0, site: 0, remote: 0, unset: 0, worked: 0 };
  for (const d of daysOfMonth(month)) {
    if (!workableDay(d, holidays)) continue;
    stats.workable++;
    for (const h of halves(days[isoDay(d)])) stats[h ?? 'unset'] += 0.5;
  }
  stats.worked = stats.workable - stats.off;
  return stats;
}
