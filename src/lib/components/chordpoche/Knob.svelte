<script lang="ts">
  // Molette de ChordPoche : glisser verticalement ou faire défiler ; l'étiquette choisit ce qu'elle règle.
  import type { ChordPocheEngine } from '#lib/chordpoche/engine.svelte.ts';

  let { engine }: { engine: ChordPocheEngine } = $props();
  let knob: HTMLDivElement;
  let lastY: number | null = null;

  // réactif : `wheel` et sa valeur lisent les réglages du moteur, qui sont en $state
  const value = $derived(engine.wheel.get());

  $effect(() => {
    // `wheel` doit être non passif pour empêcher le défilement de la page
    const onWheel = (e: WheelEvent) => { e.preventDefault(); engine.wheelBy(-Math.sign(e.deltaY) * 0.04); };
    knob.addEventListener('wheel', onWheel, { passive: false });
    return () => knob.removeEventListener('wheel', onWheel);
  });
</script>

<div class="wrap">
  <div
    class="knob"
    bind:this={knob}
    role="slider"
    tabindex="0"
    aria-label="Molette : {engine.wheel.name.toLowerCase()}"
    aria-valuemin={0}
    aria-valuemax={100}
    aria-valuenow={Math.round(value * 100)}
    style:--deg="{value * 270}deg"
    style:--rot="{value * 270 - 135}deg"
    onpointerdown={(e) => { e.preventDefault(); knob.setPointerCapture(e.pointerId); lastY = e.clientY; }}
    onpointermove={(e) => {
      if (lastY === null) return;
      const d = (lastY - e.clientY) / 160;
      if (Math.abs(d) > 0.004) { engine.wheelBy(d); lastY = e.clientY; }
    }}
    onpointerup={() => (lastY = null)}
    onkeydown={(e) => {
      if (e.key === 'ArrowUp' || e.key === 'ArrowRight') { e.preventDefault(); e.stopPropagation(); engine.wheelBy(0.05); }
      if (e.key === 'ArrowDown' || e.key === 'ArrowLeft') { e.preventDefault(); e.stopPropagation(); engine.wheelBy(-0.05); }
    }}
  >
    <i></i>
  </div>
  <button class="lbl" type="button" title="Changer ce que règle la molette" onclick={() => engine.cycleWheel()}>{engine.wheel.name}</button>
</div>

<style>
  .wrap { display: flex; flex-direction: column; align-items: center; gap: 3px; }
  .knob {
    width: 54px;
    height: 54px;
    padding: 5px;
    border-radius: 50%;
    cursor: ns-resize;
    touch-action: none;
    background: conic-gradient(from 225deg, var(--accent) 0 var(--deg), rgba(0, 0, 0, 0.35) var(--deg) 270deg, transparent 270deg);
  }
  .knob:focus-visible { outline: 2px solid var(--accent); outline-offset: 2px; }
  i {
    position: relative;
    display: block;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    background: repeating-conic-gradient(from 0deg, #2a2d30 0 6deg, #3a3e42 6deg 12deg);
    box-shadow: 0 3px 6px rgba(0, 0, 0, 0.6), inset 0 1px 1px rgba(255, 255, 255, 0.2);
  }
  i::after {
    content: '';
    position: absolute;
    left: 50%;
    top: 5px;
    width: 3px;
    height: 11px;
    margin-left: -1.5px;
    border-radius: 2px;
    background: var(--accent);
    transform-origin: 50% 17px;
    transform: rotate(var(--rot));
  }
  .lbl {
    font: 700 9px/1 system-ui, sans-serif;
    letter-spacing: 0.08em;
    color: var(--ink-dim);
    background: none;
    border: 0;
    cursor: pointer;
    padding: 2px 4px;
  }
  .wrap { flex: none; }
  @container (max-width: 520px) { .knob { width: 46px; height: 46px; } }
  @container (max-width: 400px) { .knob { width: 40px; height: 40px; padding: 4px; } .lbl { font-size: 8px; } }
</style>
