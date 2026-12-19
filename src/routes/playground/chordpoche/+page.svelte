<script lang="ts">
  // ChordPoche : synthé d'accords de poche façon HiChord.
  // L'instrument vit en version autonome dans static/chordpoche/ (une seule page HTML + PWA installable),
  // on l'embarque ici dans une iframe de même origine pour ne maintenir qu'une seule source.
  const APP_URL = '/chordpoche/index.html';

  let frame: HTMLIFrameElement | undefined = $state();
  let height = $state(1400);

  $effect(() => {
    if (!frame) return;
    let ro: ResizeObserver | undefined;
    const fit = () => {
      const doc = frame?.contentDocument;
      if (!doc) return;
      height = Math.max(doc.documentElement.scrollHeight, doc.body?.scrollHeight ?? 0) + 4;
      ro?.disconnect();
      ro = new ResizeObserver(() => { height = doc.documentElement.scrollHeight + 4; });
      ro.observe(doc.body);
    };
    frame.addEventListener('load', fit);
    fit();
    return () => { frame?.removeEventListener('load', fit); ro?.disconnect(); };
  });
</script>

<svelte:head>
  <title>ChordPoche — synthé d'accords de poche | Playground</title>
  <meta name="description" content="Un synthé d'accords de poche dans le navigateur, inspiré du HiChord : 7 boutons, joystick, arpégiateur, batterie, looper, vocoder, MIDI." />
</svelte:head>

<h1>🎹 ChordPoche</h1>
<p>
  Un clin d'œil au <a href="https://hichord.shop" target="_blank" rel="noopener">HiChord</a>, ce petit synthé d'accords
  en aluminium : sept boutons pour les sept accords de la gamme, un joystick qui les colore (7e, 9e, sus, majeur⇄mineur…),
  et tout le reste en Web Audio, sans aucune dépendance.
</p>
<p class="tips">
  Clavier : <kbd>1</kbd>…<kbd>7</kbd> (ou <kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd><kbd>G</kbd><kbd>H</kbd><kbd>J</kbd>), flèches pour le joystick,
  <kbd>B</kbd> pour la boîte à rythmes, <kbd>R</kbd> pour le looper.
  <a href="/chordpoche/index.html" target="_blank" rel="noopener">Ouvrir en plein écran / installer comme appli ↗</a>
</p>

<iframe
  bind:this={frame}
  src={APP_URL}
  title="ChordPoche"
  allow="microphone; midi; autoplay"
  style:height="{height}px"
></iframe>

<style>
  iframe {
    display: block;
    width: calc(100% + 2em);
    margin: 1em -1em 0;
    border: 0;
    border-radius: 18px;
    background: #121614;
  }
  .tips {
    font-size: 0.9em;
    opacity: 0.85;
  }
  kbd {
    border: 1px solid currentColor;
    border-bottom-width: 2px;
    border-radius: 4px;
    padding: 0 4px;
    font-size: 0.85em;
  }
</style>
