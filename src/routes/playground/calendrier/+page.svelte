<script>
  import { onMount } from 'svelte';
  import {
    STATES, isoDay, daysOfMonth, fetchPublicHolidays, fetchSchoolHolidays, DEPARTMENTS, departmentByCode,
    halves, applyState,
    encodeMonth, decodeMonth, monthStats,
  } from '#lib/calendar.js';

  const STORAGE_KEY = 'playground-calendrier';
  const WEEKDAYS = ['lun.', 'mar.', 'mer.', 'jeu.', 'ven.', 'sam.', 'dim.'];
  const today = isoDay(new Date());

  let month = $state(today.slice(0, 7));
  let days = $state({});
  let name = $state('');
  let dept = $state('75');
  let showSchool = $state(true);
  let brush = $state('remote');
  let part = $state('day'); // 'day', 'am' (matin) ou 'pm' (après-midi)
  let shared = $state(null); // { month, name, encoded } quand on ouvre un lien partagé
  // Caches des API : jours fériés par « zone/année », vacances par « zone/année scolaire » (null = en échec).
  let publicCache = $state({});
  let schoolCache = $state({});
  let copied = $state(false);
  let loaded = false;
  let painting = false;

  onMount(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
      days = saved.days ?? {};
      name = saved.name ?? '';
      dept = saved.dept ?? '75';
      showSchool = saved.showSchool ?? true;
    } catch { /* stockage illisible : on repart de zéro */ }
    readHash();
    loaded = true;
    window.addEventListener('hashchange', readHash);
    window.addEventListener('pointerup', stopPainting);
    return () => {
      window.removeEventListener('hashchange', readHash);
      window.removeEventListener('pointerup', stopPainting);
    };
  });

  function readHash() {
    const p = new URLSearchParams(location.hash.slice(1));
    const m = p.get('m');
    if (m && /^\d{4}-\d{2}$/.test(m)) {
      shared = { month: m, name: p.get('n') ?? '', encoded: p.get('d') ?? '' };
      month = m;
      if (p.get('z')) dept = departmentByCode(p.get('z')).code;
    } else {
      shared = null;
    }
  }

  $effect(() => {
    const data = { days, name, dept, showSchool };
    if (loaded) localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  });

  const department = $derived(departmentByCode(dept));

  function load(cache, key, fetcher) {
    if (key in cache) return;
    cache[key] = undefined; // en cours
    fetcher().then((v) => (cache[key] = v)).catch(() => (cache[key] = null));
  }

  // Jours fériés de l'année affichée et vacances de l'année scolaire (sept. → août), chargés au fil de la navigation.
  $effect(() => {
    const [y, m] = month.split('-').map(Number);
    const { holidayZone, schoolZone } = department;
    load(publicCache, `${holidayZone}/${y}`, () => fetchPublicHolidays(holidayZone, y));
    const start = m >= 9 ? y : y - 1;
    if (showSchool) load(schoolCache, `${schoolZone}/${start}`, () => fetchSchoolHolidays(schoolZone, `${start}-09-01`, `${start + 1}-08-31`));
  });

  const publicKey = $derived(`${department.holidayZone}/${month.slice(0, 4)}`);
  const holidays = $derived(publicCache[publicKey] ?? {});
  const publicError = $derived(publicCache[publicKey] === null);
  const schoolKey = $derived.by(() => {
    const [y, m] = month.split('-').map(Number);
    return `${department.schoolZone}/${m >= 9 ? y : y - 1}`;
  });
  const schoolHolidays = $derived(showSchool ? (schoolCache[schoolKey] ?? []) : []);
  const schoolError = $derived(showSchool && schoolCache[schoolKey] === null);
  const view = $derived(shared ? { ...shared, days: decodeMonth(shared.month, shared.encoded, holidays) } : { month, name, days });
  const stats = $derived(monthStats(view.month, view.days, holidays));
  const monthLabel = $derived(
    new Date(`${view.month}-01T12:00`).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' }),
  );
  const cells = $derived.by(() => {
    const list = daysOfMonth(view.month);
    const blanks = (list[0].getDay() + 6) % 7;
    return [...Array(blanks).fill(null), ...list.map((d) => {
      const key = isoDay(d);
      const weekend = d.getDay() === 0 || d.getDay() === 6;
      const school = schoolHolidays.find((h) => h.start <= key && key < h.end);
      const [am, pm] = halves(view.days[key]);
      return { d, key, weekend, holiday: holidays[key], school, workable: !weekend && !holidays[key], am, pm };
    })];
  });
  const monthSchoolHolidays = $derived([...new Set(cells.filter((c) => c?.school).map((c) => c.school.name))]);

  const fmt = (n) => n.toLocaleString('fr-FR');

  function shiftMonth(n) {
    const [y, m] = month.split('-').map(Number);
    month = isoDay(new Date(y, m - 1 + n, 1)).slice(0, 7);
  }

  function paint(cell) {
    if (shared || !cell?.workable) return;
    const next = { ...days };
    const value = applyState(next[cell.key], brush === 'clear' ? undefined : brush, part);
    if (value) next[cell.key] = value;
    else delete next[cell.key];
    days = next;
  }
  function startPainting(cell, e) {
    if (shared) return;
    e.preventDefault();
    painting = true;
    paint(cell);
  }
  function stopPainting() { painting = false; }

  function fillMonth() {
    const next = { ...days };
    if (brush === 'clear') return;
    for (const c of cells) {
      if (!c?.workable) continue;
      const am = part === 'pm' ? c.am : (c.am ?? brush);
      const pm = part === 'am' ? c.pm : (c.pm ?? brush);
      const value = applyState(applyState(undefined, am, 'am'), pm, 'pm');
      if (value) next[c.key] = value;
    }
    days = next;
  }
  function clearMonth() {
    if (!confirm(`Effacer toutes les saisies de ${monthLabel} ?`)) return;
    days = Object.fromEntries(Object.entries(days).filter(([k]) => !k.startsWith(month)));
  }

  const shareUrl = $derived.by(() => {
    if (typeof location === 'undefined') return '';
    const p = new URLSearchParams({ m: month, d: encodeMonth(month, days) });
    if (name) p.set('n', name);
    p.set('z', dept);
    return `${location.origin}${location.pathname}#${p}`;
  });
  async function copyLink() {
    try {
      await navigator.clipboard.writeText(shareUrl);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch {
      prompt('Copiez ce lien :', shareUrl);
    }
  }

  function leaveShared() { history.pushState(null, '', location.pathname); readHash(); }
  function importShared() {
    if (!confirm(`Remplacer vos saisies de ${monthLabel} par celles de ce lien ?`)) return;
    const m = shared.month;
    days = { ...Object.fromEntries(Object.entries(days).filter(([k]) => !k.startsWith(m))), ...view.days };
    if (shared.name) name = shared.name;
    leaveShared();
    month = m;
  }

</script>

<svelte:head>
  <title>Calendrier de présence · jours ouvrés &amp; vacances scolaires</title>
  <meta name="description" content="Calendrier de présence partageable : jours ouvrés, jours fériés, vacances scolaires, télétravail, sur site et absences." />
</svelte:head>

<main class="cal">
  <header class="top">
    <h1>Calendrier de présence</h1>
    {#if shared}
      <p class="banner">
        Vue partagée{#if shared.name}{' '}de <strong>{shared.name}</strong>{/if} (lecture seule).
        <button onclick={importShared}>Importer dans mon calendrier</button>
        <button class="link" onclick={leaveShared}>Mon calendrier</button>
      </p>
    {:else}
      <p class="intro">Choisissez un état (journée, matin ou après-midi) puis cliquez (ou glissez) sur les jours. Tout reste dans votre navigateur.</p>
    {/if}
  </header>

  <div class="bar">
    <div class="nav">
      {#if !shared}<button aria-label="Mois précédent" onclick={() => shiftMonth(-1)}>‹</button>{/if}
      <h2>{monthLabel}{#if view.name}<span class="who"><span class="dot-sep">{' · '}</span>{view.name}</span>{/if}</h2>
      {#if !shared}
        <button aria-label="Mois suivant" onclick={() => shiftMonth(1)}>›</button>
        {#if month !== today.slice(0, 7)}<button class="link" onclick={() => (month = today.slice(0, 7))}>Aujourd'hui</button>{/if}
      {/if}
    </div>
    <div class="place">
      <label class="zone">Département
        <select bind:value={dept} disabled={!!shared}>
          {#each DEPARTMENTS as d (d.code)}<option value={d.code}>{d.code} · {d.name}</option>{/each}
        </select>
      </label>
      <label class="zone"><input type="checkbox" bind:checked={showSchool} /> Vacances {department.schoolZone.replace('Zone ', 'zone ')}</label>
    </div>
  </div>

  {#if !shared}
    <div class="tools">
      <span class="brushes" role="radiogroup" aria-label="État à appliquer">
      {#each Object.entries(STATES) as [key, s] (key)}
        <button role="radio" aria-checked={brush === key} class="brush {key}" class:active={brush === key} onclick={() => (brush = key)}>
          <span class="dot"></span>{s.label}
        </button>
      {/each}
      <button role="radio" aria-checked={brush === 'clear'} class="brush clear" class:active={brush === 'clear'} onclick={() => (brush = 'clear')}>Effacer</button>
      </span>
      <span class="parts" role="radiogroup" aria-label="Période">
        {#each [['day', 'Journée'], ['am', 'Matin'], ['pm', 'Après-midi']] as [key, label] (key)}
          <button role="radio" aria-checked={part === key} class:active={part === key} onclick={() => (part = key)}>{label}</button>
        {/each}
      </span>
      <span class="sep"></span>
      <span class="actions">
      <button class="link" onclick={fillMonth} disabled={brush === 'clear'}>Compléter le mois</button>
      <button class="link" onclick={clearMonth}>Tout effacer</button>
      </span>
    </div>
  {/if}

  <div class="grid" class:readonly={shared} role="grid" aria-label={monthLabel}>
    {#each WEEKDAYS as w, i (w)}<div class="wd" class:we={i > 4} role="columnheader">{w}</div>{/each}
    {#each cells as c, i (c?.key ?? `blank${i}`)}
      {#if c}
        <button
          class="day {c.am === c.pm ? (c.am ?? '') : 'split'}"
          class:off-day={!c.workable}
          class:today={c.key === today}
          class:school={c.school}
          role="gridcell"
          data-day={c.key}
          title={[c.holiday, c.school?.name, c.am === c.pm ? c.am && STATES[c.am].label : `matin : ${STATES[c.am]?.label ?? '—'}, après-midi : ${STATES[c.pm]?.label ?? '—'}`].filter(Boolean).join(' · ') || undefined}
          disabled={!c.workable && !shared}
          onpointerdown={(e) => startPainting(c, e)}
          onpointerenter={() => painting && paint(c)}
          onkeydown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), paint(c))}
        >
          {#if c.am !== c.pm}<span class="half am {c.am ?? ''}"></span><span class="half pm {c.pm ?? ''}"></span>{/if}
          <span class="num">{c.d.getDate()}</span>
          {#if c.holiday}<span class="tag">{c.holiday}</span>
          {:else if c.am === c.pm && c.am}<span class="tag">{STATES[c.am].short}</span>
          {:else if c.am !== c.pm}<span class="tag">{STATES[c.am]?.short ?? '—'} / {STATES[c.pm]?.short ?? '—'}</span>{/if}
        </button>
      {:else}
        <div class="blank"></div>
      {/if}
    {/each}
  </div>

  <ul class="legend">
    {#each Object.entries(STATES) as [key, s] (key)}<li><span class="sw {key}"></span>{s.label}</li>{/each}
    <li><span class="sw half-sw"></span>Demi-journées (matin / après-midi)</li>
    <li><span class="sw off-day"></span>Week-end / férié</li>
    {#if showSchool}<li><span class="sw school"></span>Vacances {department.schoolZone.replace('Zone ', 'zone ')}{#if monthSchoolHolidays.length}{' '}({monthSchoolHolidays.join(', ')}){/if}</li>{/if}
  </ul>
  {#if publicError}<p class="warn">Jours fériés indisponibles pour le moment (calendrier.api.gouv.fr) : les jours ouvrés incluent les fériés.</p>{/if}
  {#if schoolError}<p class="warn">Vacances scolaires indisponibles pour le moment (data.education.gouv.fr).</p>{/if}

  <section class="stats" aria-label="Récapitulatif">
    <div><strong>{fmt(stats.workable)}</strong><span>jours ouvrés</span></div>
    <div class="worked"><strong>{fmt(stats.worked)}</strong><span>{stats.worked > 1 ? 'jours travaillés' : 'jour travaillé'}</span></div>
    <div class="site"><strong>{fmt(stats.site)}</strong><span>sur site</span></div>
    <div class="remote"><strong>{fmt(stats.remote)}</strong><span>télétravail</span></div>
    <div class="off"><strong>{fmt(stats.off)}</strong><span>{stats.off > 1 ? 'absences' : 'absence'}</span></div>
  </section>
  {#if stats.unset && stats.unset < stats.workable}<p class="note">{stats.unset > 1 ? `${fmt(stats.unset)} jours ouvrés non renseignés, comptés` : `${fmt(stats.unset)} jour ouvré non renseigné, compté`} comme travaillé{stats.unset > 1 ? 's' : ''}.</p>{/if}

  {#if !shared}
    <section class="share">
      <label>Nom affiché <input bind:value={name} placeholder="Prénom Nom" maxlength="60" /></label>
      <button class="primary" onclick={copyLink}>{copied ? 'Lien copié ✓' : 'Copier le lien du mois'}</button>
      <button onclick={() => window.print()}>Imprimer / PDF</button>
    </section>
  {/if}

  <footer class="src">
    Document indicatif, non contractuel. Jours fériés ({department.holidayZone === 'alsace-moselle' ? 'Alsace-Moselle' : department.holidayZone === 'metropole' ? 'métropole' : department.name}) :
    <a href="https://www.data.gouv.fr/fr/datasets/jours-feries-en-france/" target="_blank" rel="noopener">API jours fériés d'Etalab</a> ;
    vacances scolaires : <a href="https://data.education.gouv.fr/explore/dataset/fr-en-calendrier-scolaire/" target="_blank" rel="noopener">calendrier scolaire du ministère de l'Éducation nationale</a>.
  </footer>
</main>

<style>
  .cal {
    --site: #2f6fdb; --remote: #1f9d74; --off: #d9534f; --school: #f2b134;
    --line: #e4e4e7; --muted: #71717a; --soft: #f6f6f7;
    max-width: 52rem; margin: 0 auto; padding: 1rem;
    font-family: system-ui, sans-serif; color: #27272a;
  }
  h1 { font-size: 1.5rem; margin: 0 0 .25rem; }
  h2 { font-size: 1.25rem; margin: 0; text-transform: capitalize; min-width: 10ch; text-align: center; }
  .who { text-transform: none; font-weight: 400; color: var(--muted); }
  .intro, .note, .warn, .src { color: var(--muted); font-size: .875rem; }
  .warn { color: #a15c00; }
  .banner { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; background: #eef4ff; padding: .5rem .75rem; border-radius: .5rem; }
  button { font: inherit; cursor: pointer; border: 1px solid var(--line); background: white; border-radius: .4rem; padding: .3rem .7rem; color: inherit; }
  button:disabled { cursor: default; opacity: .5; }
  button.link { border-color: transparent; background: none; text-decoration: underline; color: var(--muted); }
  button.primary { background: #27272a; color: white; border-color: #27272a; }

  .bar, .nav, .tools, .share { display: flex; align-items: center; gap: .5rem; flex-wrap: wrap; }
  .bar { justify-content: space-between; margin: 1rem 0 .75rem; }
  .place { display: flex; gap: 1rem; flex-wrap: wrap; align-items: center; }
  .zone { font-size: .875rem; color: var(--muted); }
  select, input { font: inherit; padding: .25rem .4rem; border: 1px solid var(--line); border-radius: .4rem; }

  .tools { margin-bottom: .75rem; }
  .brushes, .actions { display: contents; }
  .brush { display: inline-flex; align-items: center; gap: .4rem; }
  .brush.active { border-color: #27272a; box-shadow: inset 0 0 0 1px #27272a; }
  .dot { width: .7rem; height: .7rem; border-radius: 50%; }
  .brush.site .dot, .sw.site { background: var(--site); }
  .brush.remote .dot, .sw.remote { background: var(--remote); }
  .brush.off .dot, .sw.off { background: var(--off); }
  .sep { flex: 1; }

  .grid { display: grid; grid-template-columns: repeat(7, 1fr); gap: 4px; user-select: none; touch-action: none; }
  .wd { font-size: .75rem; text-align: center; color: var(--muted); padding-bottom: .25rem; }
  .wd.we { opacity: .6; }
  .day {
    position: relative; aspect-ratio: 1.25; padding: .35rem; border-radius: .5rem;
    display: flex; flex-direction: column; justify-content: space-between; align-items: flex-start;
    text-align: left; border: 1px solid var(--line); background: white; overflow: hidden;
  }
  .grid.readonly .day { cursor: default; }
  .day:not(:disabled):hover { border-color: #a1a1aa; }
  .day.off-day { background: var(--soft); color: #a1a1aa; opacity: 1; }
  .day.school { box-shadow: inset 0 -4px 0 var(--school); }
  .day.today .num { background: #27272a; color: white; border-radius: 1rem; padding: 0 .4rem; }
  .num { font-weight: 600; font-size: .95rem; }
  .tag { font-size: .7rem; line-height: 1.1; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .day.site { background: var(--site); border-color: var(--site); color: white; }
  .day.remote { background: var(--remote); border-color: var(--remote); color: white; }
  .day.split { color: #27272a; }
  .day.split .num, .day.split .tag { position: relative; }
  .half { position: absolute; inset: 0; }
  .half.am { clip-path: polygon(0 0, 100% 0, 0 100%); }
  .half.pm { clip-path: polygon(100% 0, 100% 100%, 0 100%); }
  .half.site { background: #cddcf8; }
  .half.remote { background: #c8eadc; }
  .half.off { background: repeating-linear-gradient(-45deg, #fde8e7 0 6px, #fbd5d3 6px 12px); }
  .parts { display: inline-flex; margin-left: .5rem; }
  .parts button { border-radius: 0; margin-left: -1px; }
  .parts button:first-child { border-radius: .4rem 0 0 .4rem; }
  .parts button:last-child { border-radius: 0 .4rem .4rem 0; }
  .parts button.active { background: #27272a; color: white; border-color: #27272a; position: relative; }
  .day.off { background: repeating-linear-gradient(-45deg, #fde8e7 0 6px, #fbd5d3 6px 12px); border-color: #f3b3b0; color: #9b2c28; }

  .legend { list-style: none; display: flex; flex-wrap: wrap; gap: .4rem 1rem; padding: 0; margin: .75rem 0; font-size: .8rem; color: var(--muted); }
  .legend li { margin: 0; display: flex; align-items: center; gap: .35rem; }
  .sw { width: .9rem; height: .9rem; border-radius: .2rem; display: inline-block; }
  .sw.off-day { background: var(--soft); border: 1px solid var(--line); }
  .sw.half-sw { background: linear-gradient(135deg, #cddcf8 50%, #c8eadc 50%); }
  .sw.school { height: .3rem; background: var(--school); }

  .stats { display: grid; grid-template-columns: repeat(5, 1fr); gap: .5rem; margin-top: 1rem; }
  .stats div { border: 1px solid var(--line); border-radius: .5rem; padding: .6rem; text-align: center; }
  .stats strong { display: block; font-size: 1.6rem; }
  .stats span { font-size: .75rem; color: var(--muted); }
  .stats .worked strong { color: #27272a; }
  .stats .site strong { color: var(--site); }
  .stats .remote strong { color: var(--remote); }
  .stats .off strong { color: var(--off); }
  .share { margin: 1.25rem 0; padding-top: 1rem; border-top: 1px solid var(--line); }
  .share label { font-size: .875rem; color: var(--muted); flex: 1; }
  .src { margin-top: 1.5rem; }

  @media (max-width: 36rem) {
    .cal { padding: .25rem 0; }
    h1 { font-size: 1.3rem; }
    .intro { margin: 0; }
    .bar { margin: .75rem 0 .5rem; gap: .5rem; }
    .nav { width: 100%; flex-wrap: nowrap; }
    .nav h2 { flex: 1; min-width: 0; font-size: 1.1rem; line-height: 1.2; }
    .nav button:not(.link) { padding: .4rem .8rem; }
    .nav .link { display: none; }
    .who { display: block; font-size: .85rem; }
    .dot-sep { display: none; }
    .place { width: 100%; gap: .5rem; }
    .place label:first-child { flex: 1; display: flex; align-items: center; gap: .4rem; }
    .place select { flex: 1; min-width: 0; }
    .tools { display: grid; grid-template-columns: repeat(4, 1fr); gap: .35rem; }
    .brushes { display: contents; }
    .brush { justify-content: center; padding: .4rem .2rem; font-size: .8rem; gap: .25rem; }
    .brush .dot { width: .55rem; height: .55rem; }
    .parts { grid-column: 1 / -1; margin: 0; display: grid; grid-template-columns: repeat(3, 1fr); }
    .parts button { font-size: .85rem; padding: .4rem 0; }
    .sep { display: none; }
    .actions { grid-column: 1 / -1; display: flex; justify-content: space-between; }
    .actions .link { padding: .2rem 0; font-size: .85rem; }
    .grid { gap: 3px; }
    .day { aspect-ratio: 1; padding: .2rem .25rem; border-radius: .4rem; }
    .num { font-size: .85rem; }
    .tag { display: none; }
    .legend { gap: .25rem .75rem; font-size: .75rem; margin: .5rem 0; }
    .stats { grid-template-columns: repeat(5, 1fr); gap: .25rem; }
    .stats div { padding: .4rem .1rem; }
    .stats strong { font-size: 1.15rem; }
    .stats span { font-size: .62rem; display: block; line-height: 1.2; }
    .note { font-size: .78rem; }
    .share { display: grid; grid-template-columns: 1fr 1fr; }
    .share label { grid-column: 1 / -1; display: flex; flex-direction: column; gap: .25rem; }
    .share button { white-space: nowrap; font-size: .85rem; padding: .5rem .25rem; }
    .src { font-size: .78rem; }
  }
  @media print {
    .tools, .share, .banner button, .nav button, .intro, .zone input, .place select { display: none; }
    .cal { max-width: none; }
    .day, .sw, .stats div { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  }
</style>
