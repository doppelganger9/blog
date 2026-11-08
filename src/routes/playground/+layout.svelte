<script lang="ts">
  import { page } from '$app/state';
  import { toolForPath, toolTitle } from '#lib/playground.ts';

  let { children } = $props();

  // Title and description of each tool page come from the registry of src/lib/playground.ts
  // (a page whose title changes on its own, like tab-counter, sets `dynamicTitle`).
  const tool = $derived(toolForPath(page.url.pathname));
</script>

<svelte:head>
  {#if tool}
    {#if !tool.dynamicTitle}
      <title>{toolTitle(tool)}</title>
    {/if}
    <meta name="description" content={tool.description[tool.lang]} />
    <meta property="og:title" content={tool.name[tool.lang]} />
    <meta property="og:description" content={tool.description[tool.lang]} />
  {/if}
</svelte:head>

{@render children()}
