<script lang="ts">
  import { page } from '$app/state';
  import { HUB_LANG, playgroundLang, toolForPath, toolTitle } from '#lib/playground.ts';

  let { children } = $props();

  // Title and description of each tool page come from the registry of src/lib/playground.ts
  // (a page whose title changes on its own, like tab-counter, sets `dynamicTitle`).
  const tool = $derived(toolForPath(page.url.pathname));
  const isHub = $derived(!tool && playgroundLang(page.url.pathname) === HUB_LANG);
  const HUB_DESCRIPTION = 'Les petits outils et expériences de lacourt.dev : décodeur de JWT, tirage au sort, métronome, QR codes…';
</script>

<svelte:head>
  {#if tool}
    {#if !tool.dynamicTitle}
      <title>{toolTitle(tool)}</title>
    {/if}
    <meta name="description" content={tool.description[tool.lang]} />
    <meta property="og:title" content={tool.name[tool.lang]} />
    <meta property="og:description" content={tool.description[tool.lang]} />
  {:else if isHub}
    <title>Playground · lacourt.dev</title>
    <meta name="description" content={HUB_DESCRIPTION} />
    <meta property="og:title" content="Playground" />
    <meta property="og:description" content={HUB_DESCRIPTION} />
  {/if}
</svelte:head>

{@render children()}

{#if tool?.why}
  <!-- TR-14: the pun of the name, for those who want it spelled out -->
  <details class="why" lang={tool.lang}>
    <summary>{tool.lang === 'fr' ? 'Pourquoi ce nom ?' : 'Why this name?'}</summary>
    <p>{tool.why[tool.lang]}</p>
  </details>
{/if}

<style>
  .why { margin: 2rem auto 0; max-width: 42em; font-size: 0.9rem; color: #555; }
  .why summary { cursor: pointer; }
</style>
