// The tools of /playground: one entry per route of src/routes/playground. Used for the <title>
// and description of each tool page (src/routes/playground/+layout.svelte), its <html lang>
// (src/hooks.server.js), and the /playground hub page (src/routes/playground/+page.svelte).
// `lang` is the language of the tool's interface; `section` is 'tools' (polished, promoted)
// or 'lab' (experiments); `dynamicTitle` when the page manages its own <title>; `tagline` plays
// with the pun of the name on the hub without spelling it out, `why` explains it on the tool page,
// folded behind « Pourquoi ce nom ? » (TR-14); `hidden` keeps a page off the hub.

export type Lang = 'en' | 'fr';
export type Section = 'tools' | 'lab';

export interface PlaygroundTool {
  slug: string;
  lang: Lang;
  section: Section;
  name: Record<Lang, string>;
  description: Record<Lang, string>;
  dynamicTitle?: boolean;
  tagline?: Record<Lang, string>;
  why?: Record<Lang, string>;
  hidden?: boolean;
}

/** Language of the /playground hub page. */
export const HUB_LANG: Lang = 'fr';

export const PLAYGROUND_TOOLS: PlaygroundTool[] = [
  { slug: 'accords', lang: 'fr', section: 'lab',
    name: { fr: 'Explorateur de gammes et accords', en: 'Scales and chords explorer' },
    description: { fr: 'Voir, entendre et jouer gammes et accords : piano, manche de basse, portée.', en: 'See, hear and play scales and chords: piano, bass fretboard, staff.' } },
  { slug: 'app-review-links', lang: 'en', section: 'lab',
    name: { fr: "Liens d'avis App Store et Play Store", en: 'App review links' },
    description: { fr: "Générer des liens d'avis pour tester comment ils s'ouvrent sur mobile.", en: 'Generate app review links to test how they open on mobile devices.' } },
  { slug: 'au-hasard', lang: 'fr', section: 'tools',
    name: { fr: 'Tirage au sort', en: 'Random order' },
    description: { fr: "Tirer au sort l'ordre de passage d'un daily ou d'un tour de table.", en: 'Draw a random speaking order for a daily meeting or a round table.' } },
  { slug: 'audio', lang: 'en', section: 'lab',
    name: { fr: 'Web Audio API', en: 'Web Audio API' },
    description: { fr: 'Charger un fichier MP3 et le jouer avec la Web Audio API.', en: 'Load an MP3 file and play it with the Web Audio API.' } },
  { slug: 'bigeditabletext', lang: 'en', section: 'tools',
    name: { fr: 'Texte en grand', en: 'Big text' },
    description: { fr: 'Afficher un texte en très grand, par exemple son estimation de planning poker.', en: 'Show a text in huge letters, for instance your planning poker estimate.' } },
  { slug: 'blabla', lang: 'en', section: 'lab',
    name: { fr: 'Synthèse vocale', en: 'Speech synthesis' },
    description: { fr: "Essayer la synthèse vocale du navigateur : langues, voix, débit et hauteur.", en: "Try the browser's speech synthesis: languages, voices, rate and pitch." } },
  { slug: 'box-timer', lang: 'en', section: 'lab',
    name: { fr: 'Fractionné', en: 'Interval timer' },
    description: { fr: 'Minuteur de séances par rounds : HIIT, marche, course.', en: 'Round-based workout timer: HIIT, walking, running.' } },
  { slug: 'chrono', lang: 'en', section: 'lab',
    name: { fr: 'Chrono (expérience)', en: 'Stopwatch (experiment)' },
    description: { fr: "Une expérience rapide de chronomètre avec requestAnimationFrame.", en: 'A quick stopwatch experiment with requestAnimationFrame.' } },
  { slug: 'dev-tools', lang: 'en', section: 'lab',
    name: { fr: 'Outils pour développeurs', en: 'Developer tools' },
    description: { fr: 'Encoder et décoder URL et Base64, formater du JSON, sans rien envoyer.', en: 'Encode and decode URLs and Base64, pretty-print JSON, nothing sent anywhere.' } },
  { slug: 'eliza', lang: 'en', section: 'lab',
    name: { fr: 'ELIZA', en: 'ELIZA' },
    description: { fr: 'Discuter avec ELIZA, le chatbot historique de 1966.', en: 'Chat with ELIZA, the historic 1966 chatbot.' } },
  { slug: 'falling-emojis', lang: 'fr', section: 'lab',
    name: { fr: "Pluie d'emojis", en: 'Falling emojis' },
    description: { fr: "Faire pleuvoir les emojis de son choix, et partager le lien.", en: 'Make the emojis of your choice rain on the screen, and share the link.' } },
  { slug: 'jwt', lang: 'en', section: 'tools',
    name: { fr: 'Décodeur de JWT', en: 'JWT decoder' },
    description: { fr: "Décoder un JSON Web Token dans le navigateur, sans l'envoyer nulle part.", en: 'Decode a JSON Web Token in your browser, without sending it anywhere.' } },
  { slug: 'looper', lang: 'fr', section: 'lab',
    name: { fr: 'Enregistreur multipiste', en: 'Multitrack looper' },
    description: { fr: 'Enregistrer des pistes audio, les découper et les jouer en boucle.', en: 'Record audio tracks, trim them and play them in a loop.' } },
  { slug: 'md', lang: 'fr', section: 'tools',
    name: { fr: 'Éditeur Markdown', en: 'Markdown editor' },
    description: { fr: 'Éditeur Markdown avec aperçu immédiat et diagrammes, gardé dans le navigateur.', en: 'Markdown editor with live preview and diagrams, kept in your browser.' } },
  { slug: 'poker-planning', lang: 'fr', section: 'lab',
    name: { fr: 'Planning poker', en: 'Planning poker' },
    description: { fr: 'Estimer en équipe, sans compte, avec des cartes partagées en temps réel.', en: 'Estimate as a team, no account needed, with cards shared in real time.' } },
  { slug: 'poll', lang: 'fr', section: 'lab',
    name: { fr: 'Sondage de sûreté psychologique', en: 'Psychological safety poll' },
    description: { fr: "Sondage sur la sûreté psychologique dans l'équipe.", en: 'A poll about psychological safety within the team.' } },
  { slug: 'poupoulse', lang: 'fr', section: 'tools',
    name: { fr: 'Poupoulse', en: 'Poupoulse' },
    description: { fr: 'Métronome visuel et sonore qui accélère pour travailler la vitesse.', en: 'Visual and audible metronome that speeds up to train your tempo.' },
    tagline: { fr: 'Le métronome à huit bras.', en: 'The eight-armed metronome.' },
    why: { fr: 'Pulse, la pulsation, avec un poulpe et une poule dedans : Pou-poulse.', en: 'Pulse, the beat, with an octopus (poulpe) and a hen (poule) in it: Pou-poulse.' } },
  { slug: 'simple-module-example', lang: 'en', section: 'lab', hidden: true,
    name: { fr: 'Exemple de module simple', en: 'Simple module example' },
    description: { fr: "Test du cycle de vie d'une page SvelteKit.", en: 'A test of the page lifecycle in SvelteKit.' } },
  { slug: 'tab-counter', lang: 'fr', section: 'tools', dynamicTitle: true,
    name: { fr: "Chrono d'onglet", en: 'Tab timer' },
    description: { fr: "Le temps écoulé, affiché dans le titre de l'onglet.", en: 'Elapsed time, shown in the title of the browser tab.' } },
  { slug: 'tabasse', lang: 'fr', section: 'lab',
    name: { fr: 'TaBasse', en: 'TaBasse' },
    description: { fr: 'Bac à sable audio et visuel dédié à la basse : gammes sur le manche.', en: 'Audio and visual sandbox for the bass guitar: scales on the fretboard.' },
    tagline: { fr: 'Le manche qui tabasse.', en: 'The fretboard that hits hard.' },
    why: { fr: '« Ta basse », l’instrument, et « ça tabasse » : ça envoie du lourd.', en: '« Ta basse » is French for your bass, and « ça tabasse » for it hits hard.' } },
  { slug: 'time-boxing', lang: 'en', section: 'lab',
    name: { fr: 'Time Boxing', en: 'Time Boxing' },
    description: { fr: 'Une boîte à temps pour les ateliers et les réunions.', en: 'A time box for workshops and meetings.' },
    tagline: { fr: 'Mettre les réunions K.-O.', en: 'Knock your meetings out.' },
    why: { fr: 'Le time boxing donne une durée fixe à une activité. Ici on le prend au pied de la lettre : on boxe le temps, round après round.', en: 'Time boxing gives an activity a fixed duration. Here it is taken literally: boxing the time, round after round.' } },
  { slug: 'typing-train', lang: 'en', section: 'lab',
    name: { fr: 'Typing Train', en: 'Typing Train' },
    description: { fr: 'Un jeu pour entraîner sa vitesse de frappe au clavier.', en: 'A game to train your typing speed.' },
    tagline: { fr: 'En voiture, clavier !', en: 'All aboard, keyboard!' },
    why: { fr: 'Typing, taper ; train, s’entraîner… et un train qui avance quand on tape juste.', en: 'Typing to train, and a train that moves on when you type right.' } },
  { slug: 'walking-bass', lang: 'fr', section: 'lab',
    name: { fr: 'Walking bass', en: 'Walking bass' },
    description: { fr: 'Générer une ligne de walking bass à partir d’une grille d’accords.', en: 'Generate a walking bass line from a chord chart.' } },
  { slug: 'qr-code', lang: 'en', section: 'tools',
    name: { fr: 'Générateur de QR code', en: 'QR code generator' },
    description: { fr: 'Générer un QR code à imprimer ou à télécharger, sans pistage ni expiration.', en: 'Generate a QR code to print or download, with no tracking and no expiry.' } },
];

export function findTool(slug: string): PlaygroundTool | undefined {
  return PLAYGROUND_TOOLS.find((tool) => tool.slug === slug);
}

/** The tool of a /playground/<slug> path (trailing slash, sub-path or .html allowed). */
export function toolForPath(pathname: string): PlaygroundTool | undefined {
  const slug = pathname.match(/^\/playground\/([^/.]+)/)?.[1];
  return slug ? findTool(slug) : undefined;
}

/** Language of a /playground page: the tool's, or the hub's. */
export function playgroundLang(pathname: string): Lang | undefined {
  if (/^\/playground\/?$/.test(pathname)) return HUB_LANG;
  return toolForPath(pathname)?.lang;
}

export interface HubSection {
  id: Section;
  tools: PlaygroundTool[];
}

/** The sections of the hub, tools first, each sorted by name; hidden pages left out. */
export function hubSections(lang: Lang = HUB_LANG): HubSection[] {
  const collator = new Intl.Collator(lang, { sensitivity: 'base' });
  return (['tools', 'lab'] as const).map((id) => ({
    id,
    tools: PLAYGROUND_TOOLS.filter((tool) => tool.section === id && !tool.hidden)
      .sort((a, b) => collator.compare(a.name[lang], b.name[lang])),
  }));
}

/**
 * What search engines may index (TR-10): the hub and the polished tools go in the sitemap
 * (paths relative to the site root), the lab experiments and hidden pages are disallowed in robots.txt.
 */
export function crawlerRules(): { sitemap: string[]; disallow: string[] } {
  return {
    sitemap: ['playground/', ...hubSections()[0].tools.map((tool) => `playground/${tool.slug}`)],
    disallow: PLAYGROUND_TOOLS.filter((tool) => tool.section === 'lab').map((tool) => `/playground/${tool.slug}`),
  };
}

/** `<title>` of a tool page, in the language of the tool. */
export function toolTitle(tool: PlaygroundTool): string {
  return `${tool.name[tool.lang]} · Playground · lacourt.dev`;
}
