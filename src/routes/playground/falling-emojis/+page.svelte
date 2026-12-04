<script lang="ts">
  import { onMount } from 'svelte';
  import FallingEmojis from '#lib/components/FallingEmojis.svelte';
  import { DEFAULT_SETTINGS, graphemes, parseSettings, settingsHash, type FallingSettings } from '#lib/fallingEmojis.ts';

  let settings = $state<FallingSettings>({ ...DEFAULT_SETTINGS });
  let run = $state(0); // restarts the rain
  let emojis = $state(DEFAULT_SETTINGS.characters.join(''));
  let copied = $state(false);

  function apply() {
    settings = parseSettings(location.hash);
    emojis = settings.characters.join('');
    run += 1;
  }

  onMount(() => {
    apply();
    addEventListener('hashchange', apply);
    return () => removeEventListener('hashchange', apply);
  });

  function update(event: SubmitEvent) {
    event.preventDefault();
    const characters = graphemes(emojis);
    history.replaceState(null, '', settingsHash({ ...settings, characters: characters.length ? characters : DEFAULT_SETTINGS.characters }));
    apply();
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(location.href);
      copied = true;
      setTimeout(() => (copied = false), 2000);
    } catch { /* clipboard not allowed */ }
  }
</script>

{#key run}
  <FallingEmojis characters={settings.characters} numberOfFallingItems={settings.count} speed={settings.speed} rainingTimes={-1} />
{/key}

<form class="controls" onsubmit={update}>
  <label>Emojis <input bind:value={emojis} /></label>
  <label>Nombre <input type="number" min="1" max="300" bind:value={settings.count} /></label>
  <label>Vitesse <input type="number" min="0.1" max="10" step="0.1" bind:value={settings.speed} /></label>
  <button type="submit">Faire pleuvoir</button>
  <button type="button" onclick={copyLink}>{copied ? 'Lien copié' : 'Copier le lien'}</button>
</form>

<style>
  .controls {
    position: relative;
    z-index: 20;
    display: flex;
    flex-wrap: wrap;
    gap: 0.6rem;
    align-items: center;
    background: rgba(255, 255, 255, 0.85);
    padding: 0.6rem;
    border-radius: 8px;
  }
  input { width: 6em; font-size: 1rem; }
  label:first-child input { width: 10em; }
</style>
