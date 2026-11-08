<script lang="ts">
  import { HUB_LANG, hubSections } from '#lib/playground.ts';

  // The /playground hub (TR-10, TR-11): every tool of the registry of src/lib/playground.ts,
  // the polished ones first, then the experiments.
  const lang = HUB_LANG;
  const sections = hubSections(lang);
  const HEADINGS = {
    tools: { title: 'Outils', intro: 'Des outils du quotidien, peaufinés : ils tournent dans le navigateur et n’envoient rien.' },
    lab: { title: 'Laboratoire', intro: 'Des expériences et des bacs à sable, parfois brut de décoffrage.' },
  };
</script>

<div class="hub">
  <h1>Playground</h1>
  <p class="intro">
    Les petits outils et expériences de ce blog. Tout se passe dans votre navigateur ; certaines pages sont en anglais
    (<abbr title="interface en anglais">en</abbr>).
  </p>

  {#each sections as section (section.id)}
    <section aria-labelledby="section-{section.id}">
      <h2 id="section-{section.id}">{HEADINGS[section.id].title}</h2>
      <p>{HEADINGS[section.id].intro}</p>
      <ul class="tools">
        {#each section.tools as tool (tool.slug)}
          <li>
            <a href="/playground/{tool.slug}" hreflang={tool.lang}>
              <span class="name">{tool.name[lang]}</span>
              {#if tool.lang !== lang}<span class="lang" title="interface en anglais">{tool.lang}</span>{/if}
            </a>
            <p class="description">{tool.description[lang]}</p>
            {#if tool.tagline}<p class="tagline">{tool.tagline[lang]}</p>{/if}
          </li>
        {/each}
      </ul>
    </section>
  {/each}
</div>

<style>
  .intro { margin-top: 0; }
  h2 { margin-top: 2rem; }
  .tools { list-style: none; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(min(16rem, 100%), 1fr)); gap: 0.8rem; }
  .tools li { margin: 0; border: 1px solid #ddd; border-radius: 8px; padding: 0.7rem 0.9rem; }
  .tools a { font-weight: bold; font-size: 1.1rem; text-decoration: none; }
  .tools a:hover .name { text-decoration: underline; }
  .lang { font-size: 0.7rem; font-weight: normal; text-transform: uppercase; border: 1px solid currentColor; border-radius: 3px; padding: 0 0.25rem; margin-left: 0.4rem; vertical-align: middle; }
  .description { margin: 0.3rem 0 0; font-size: 0.95rem; }
  .tagline { margin: 0.3rem 0 0; font-size: 0.85rem; font-style: italic; color: #666; }
</style>
