<script lang="ts">
  import { onMount } from 'svelte';
  import { flip } from 'svelte/animate';
  import Avatar from '#lib/components/Avatar.svelte';
  import { formatOrder, parseNames, shuffleAvoidingFirst, shuffleSteps } from '#lib/draw.ts';

  interface Person { id: number; name: string; present: boolean }

  const STORAGE_KEY = 'au-hasard:v1';
  const STEP_MS = 220;
  const STEPS = 5;

  let people = $state<Person[]>([]);
  let newName = $state('');
  let drawn = $state(false); // the list shows a drawn order (numbers, current person)
  let shuffling = $state(false);
  let current = $state(0); // index, among the present people, of the person speaking
  let lastFirst = $state<string | null>(null); // who opened the previous draw
  let copied = $state('');
  let nextId = 1;

  const present = $derived(people.filter((p) => p.present));

  function save() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ names: people.map((p) => [p.name, p.present]), lastFirst }));
    } catch { /* private browsing or storage disabled: the list just won't be kept */ }
  }

  function load(names: [string, boolean][]) {
    people = names.map(([name, isPresent]) => ({ id: nextId++, name, present: isPresent !== false }));
  }

  onMount(() => {
    const fromUrl = new URLSearchParams(location.hash.slice(1)).get('noms');
    if (fromUrl) {
      load(parseNames(fromUrl.replaceAll('|', '\n')).map((name) => [name, true]));
      return;
    }
    try {
      const stored = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null');
      if (stored?.names) load(stored.names);
      lastFirst = stored?.lastFirst ?? null;
    } catch { /* nothing stored */ }
  });

  function add(names: string[]) {
    if (!names.length) return;
    people = [...people, ...names.map((name) => ({ id: nextId++, name, present: true }))];
    drawn = false;
    save();
  }

  function submit(event: SubmitEvent) {
    event.preventDefault();
    add(parseNames(newName));
    newName = '';
  }

  function paste(event: ClipboardEvent) {
    const text = event.clipboardData?.getData('text') ?? '';
    if (!/[\n,;]/.test(text)) return; // a single name: let the input take it
    event.preventDefault();
    add(parseNames(newName + text));
    newName = '';
  }

  function remove(id: number) {
    people = people.filter((p) => p.id !== id);
    current = Math.min(current, Math.max(present.length - 1, 0));
    save();
  }

  function togglePresent(person: Person) {
    person.present = !person.present;
    drawn = false;
    save();
  }

  /** Present people in `order`, then the absent ones, in their current order. */
  const withAbsentLast = (order: Person[]) => [...order, ...people.filter((p) => !p.present)];

  async function draw() {
    if (present.length < 2 || shuffling) return;
    const final = shuffleAvoidingFirst(present, (p) => p.name === lastFirst);
    const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const orders = reducedMotion ? [final] : shuffleSteps(present, final, STEPS);
    shuffling = true;
    drawn = false;
    for (const order of orders) {
      people = withAbsentLast(order);
      if (order !== orders.at(-1)) await new Promise((resolve) => setTimeout(resolve, STEP_MS));
    }
    shuffling = false;
    drawn = true;
    current = 0;
    lastFirst = final[0].name;
    save();
  }

  function next() {
    if (current < present.length) current += 1;
  }

  async function copy(text: string, what: string) {
    try {
      await navigator.clipboard.writeText(text);
      copied = what;
      setTimeout(() => (copied = ''), 2000);
    } catch { copied = ''; }
  }

  const shareUrl = () => `${location.origin}${location.pathname}#noms=${encodeURIComponent(people.map((p) => p.name).join('|'))}`;

  // colour of a person: follows the person when the list is shuffled
  const colorOf = (person: Person) => `var(--color-${((person.id - 1) % 10) + 1})`;
  const rankOf = (person: Person) => present.findIndex((p) => p.id === person.id);
</script>

<div class="container">
  <header>
    <h1>Tirage au sort</h1>
    <p>L'ordre de passage d'un daily, d'un tour de table ou d'un ordre du jour. La liste reste dans ce navigateur.</p>
  </header>

  <form onsubmit={submit}>
    <input
      type="text"
      bind:value={newName}
      onpaste={paste}
      placeholder="Un nom, ou une liste collée (un par ligne)"
      aria-label="Nom à ajouter"
    />
    <button type="submit">Ajouter</button>
  </form>

  {#if people.length > 0}
    <ol class="people" class:drawn class:shuffling aria-live="polite">
      {#each people as person (person.id)}
        {@const rank = rankOf(person)}
        <li
          animate:flip={{ duration: STEP_MS }}
          class:absent={!person.present}
          class:current={drawn && person.present && rank === current}
          class:done={drawn && person.present && rank < current}
          style="--person-color: {colorOf(person)}"
        >
          <span class="rank">{drawn && person.present ? `${rank + 1}.` : ''}</span>
          <Avatar name={person.name} color={colorOf(person)} />
          <span class="name">{person.name}</span>
          <label class="presence" title={person.present ? 'Marquer absent' : 'Marquer présent'}>
            <input type="checkbox" checked={person.present} onchange={() => togglePresent(person)} disabled={shuffling} />
            <span class="visually-hidden">Présent</span>
          </label>
          <button class="delete" onclick={() => remove(person.id)} title="Retirer {person.name}" disabled={shuffling}>&times;</button>
        </li>
      {/each}
    </ol>

    <div class="actions">
      <button class="draw" onclick={draw} disabled={present.length < 2 || shuffling}>
        {drawn ? 'Nouveau tirage' : 'Tirer au sort !'}
      </button>
      {#if drawn}
        <button onclick={next} disabled={current >= present.length}>
          {current >= present.length ? 'Tout le monde est passé' : current === present.length - 1 ? 'Terminer' : 'Suivant'}
        </button>
        <button onclick={() => copy(formatOrder(present.map((p) => p.name)), 'ordre')}>Copier l'ordre</button>
      {/if}
      <button onclick={() => copy(shareUrl(), 'lien')}>Copier le lien de la liste</button>
    </div>
    {#if copied}<p class="copied" role="status">{copied === 'lien' ? 'Lien copié' : 'Ordre copié'}</p>{/if}
  {:else}
    <p class="empty">Ajoutez des noms pour commencer.</p>
  {/if}
</div>

<style>
  .container {
    --color-1: #d90429; --color-2: #0096c7; --color-3: #e07c00; --color-4: #588157; --color-5: #8e24aa;
    --color-6: #e0457b; --color-7: #007f5f; --color-8: #c4573a; --color-9: #3d405b; --color-10: #1f9e92;
    max-width: 640px;
    margin: 1rem auto;
    font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
  }
  header { text-align: center; margin-bottom: 1.5rem; }
  h1 { color: #333; font-size: 2.2rem; margin-bottom: 0.5rem; }
  form { display: flex; gap: 0.5rem; margin-bottom: 1rem; }
  input[type='text'] { flex-grow: 1; min-width: 0; padding: 0.7rem; border: 1px solid #ccc; border-radius: 4px; font-size: 1rem; }
  button { padding: 0.6rem 1rem; border: none; border-radius: 4px; background-color: #007bff; color: white; font-size: 1rem; cursor: pointer; }
  button:hover:enabled { background-color: #0056b3; }
  button:disabled { background-color: #a0a0a0; cursor: not-allowed; }

  .people { list-style: none; padding: 0; margin: 0; }
  .people li {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    padding: 0.5rem 0.75rem;
    margin-bottom: 0.4rem;
    border-radius: 6px;
    border-left: 5px solid var(--person-color);
    background-color: color-mix(in srgb, var(--person-color) 10%, white);
    color: #222;
    transition: opacity 0.2s, transform 0.2s;
  }
  .people .rank { min-width: 1.8rem; font-weight: 900; font-size: 1.2rem; color: var(--person-color); }
  .people .name { flex-grow: 1; font-size: 1.1rem; overflow-wrap: anywhere; }
  .people li.current { transform: scale(1.03); box-shadow: 0 2px 8px rgba(0, 0, 0, 0.15); font-weight: 700; }
  .people li.done { opacity: 0.45; }
  .people li.done .name::after { content: ' ✓'; }
  .people li.absent { opacity: 0.4; background-color: #f3f3f3; border-left-color: #bbb; }
  .people li.absent .name { text-decoration: line-through; }
  .shuffling li { transform: rotate(-1deg); }
  .presence input { width: 1.2rem; height: 1.2rem; }
  .delete { background: transparent; color: #c0392b; font-size: 1.5rem; line-height: 1; padding: 0 0.4rem; }
  .delete:hover:enabled { background: transparent; color: #8e1b10; }

  .actions { display: flex; flex-wrap: wrap; gap: 0.5rem; justify-content: center; margin: 1.5rem 0 0.5rem; }
  .draw { background-color: #28a745; font-size: 1.15rem; padding: 0.7rem 1.8rem; }
  .draw:hover:enabled { background-color: #218838; }
  .copied, .empty { text-align: center; color: #555; }
  .visually-hidden { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); }

  @media (prefers-reduced-motion: reduce) {
    .people li, .shuffling li { transition: none; transform: none; }
  }
</style>
