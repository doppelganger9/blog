<script lang="ts">
  import { Timer, formatElapsed } from "#lib/chrono.ts";
  import { onMount } from "svelte";
  import { get } from "svelte/store";
  import { favicon } from "#lib/stores/favicon.ts";

  // CORRECT WAY to define props with default values and expose as attributes
  // The default value for the prop itself is handled by JavaScript's destructuring default.
  // The `attribute: true` option is passed directly to the prop definition,
  // indicating it should sync with an HTML attribute.
  const {
    showHelp = "true", // JavaScript default value
    updateTitleWithTimeElapsed = "true" // JavaScript default value
  } = $props<{
    showHelp?: string; // Mark as optional as it might not be provided via prop or attribute
    updateTitleWithTimeElapsed?: string; // Mark as optional
  }, {
    attribute: true; // This applies to ALL props in this $props() block
  }>();

  let suffix = $state("⏹");
  let title = $state("00:00");
  let t = $state<Timer | undefined>(undefined); // Typage avec undefined car il est initialisé plus tard
  let intervalHandler: ReturnType<typeof setInterval> | undefined = $state(undefined);
  let perf: Performance | undefined = $state(undefined);

  // the site's favicon, given back when leaving the page
  const initialFaviconValue = get(favicon);

  // TAB-4: optional target duration (15 min for a daily): past it, the title and the favicon say so
  const TARGETS = [0, 5, 10, 15, 30, 45, 60];
  let targetMinutes = $state(0);
  let elapsedMs = $state(0);
  const overTarget = $derived(targetMinutes > 0 && elapsedMs > targetMinutes * 60_000);
  const shownTitle = $derived(`${overTarget ? '⚠ ' : ''}${title}${suffix ? ' ' + suffix : ''}`);
  $effect(() => {
    if (updateTitleWithTimeElapsed === 'true') favicon.set(`https://fav.farm/${encodeURIComponent(overTarget ? '🔴' : '⏱')}`);
  });

  function refresh() {
    if (t) {
      t.update();
      elapsedMs = t.elapsed;
      title = formatElapsed(t.elapsed);
    }
  }

  const stopTimer = () => {
    if (t) { // Vérifier si t est défini avant d'appeler stop()
      refresh();
      t.stop();
    }
    suffix = "⏸";
    if (intervalHandler) {
      clearInterval(intervalHandler);
      intervalHandler = undefined; // Réinitialiser pour éviter de le conserver
    }
  };

  const continueTimer = () => {
    if (t) { // Vérifier si t est défini avant d'appeler start()
      t.start();
    } else {
      // Si le timer n'a pas été démarré, le démarrer
      startTimer();
      return; // Sortir après le démarrage pour éviter le double intervalle
    }
    if (intervalHandler) {
      clearInterval(intervalHandler);
    }
    intervalHandler = setInterval(() => {
      refresh();
      suffix = "⏵";
    }, 1000);
  };

  const startTimer = () => {
    title = "00:00";
    suffix = "⏵";
    elapsedMs = 0;
    t = new Timer({
      duration: Infinity, // TAB-1: no more stop at 30:00
      elapsed: 0,
      perf: perf! // Utilisation de l'opérateur non-null assertion car perf sera initialisé au onMount
    });

    if (intervalHandler) {
      clearInterval(intervalHandler);
    }

    t.start();
    intervalHandler = setInterval(refresh, 1000);
  };

  onMount(() => {

    // il faut attendre pour avoir accès à `window` sinon on est hors navigateur (SSR, etc.)
    perf = window.performance;

    return () => {
      // unMount function
      favicon.set(initialFaviconValue); 
    };
  });
</script>

<svelte:options customElement="tab-counter" />

<svelte:head>
  {#if updateTitleWithTimeElapsed === 'true'}
    <title>{shownTitle}</title>
  {/if}
</svelte:head>

<div>
  <h1>Tab Counter</h1>
  <div class="flexed">
    <h2>Temps écoulé {suffix}:</h2>
    <div class="elapsed" class:over={overTarget}>{title}</div>
    <label class="target">
      Durée cible
      <select bind:value={targetMinutes}>
        {#each TARGETS as minutes}
          <option value={minutes}>{minutes ? `${minutes} min` : 'aucune'}</option>
        {/each}
      </select>
    </label>

    <div class="buttons">
      <button onclick={startTimer}>↪ | redémarrer</button>
      <button onclick={stopTimer}>⏸ | arrêter</button>
      <button onclick={continueTimer}>▶ | continuer</button>
    </div>
    {#if showHelp === 'true'}
      <div class="about">
        <p>Un time-boxer qui s’affiche dans le titre de l'onglet (title page)</p>
        <p>La favicon vient de <a href="https://fav.farm">fav.farm</a></p>
      </div>
    {/if}
  </div>
</div>

<style>
  h1 {
    color: violet;
  }
  h2 {
    margin-top: 10px;
  }
  .elapsed {
    display: inline-block;
    font-size: 20vmin;
    font-family: monospace;
  }
  .flexed {
    display: flex;
    flex-direction: column;
    align-items: center;
  }
  .elapsed.over {
    color: #c0392b;
  }
  .target {
    margin-bottom: 0.5rem;
  }
  .buttons {
    display: flex;
    flex-wrap: wrap;
    justify-content: center;
  }
  button {
    width: 120px;
    height: 50px;
    margin: 10px;
    padding: 10px;
  }
  .about {
    margin: 20px;
    padding: 20px;
    font-size: small;
    background-color: lightcyan;
  }
</style>