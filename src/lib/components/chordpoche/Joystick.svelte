<script lang="ts">
  // Joystick à 8 directions qui reste en place, comme celui du HiChord : on le tire, il garde sa position ;
  // un appui sans glisser le ramène au centre.
  import { JOY, type JoyDir } from '#lib/chordpoche/theory.ts';
  import type { ChordPocheEngine } from '#lib/chordpoche/engine.svelte.ts';

  let { engine }: { engine: ChordPocheEngine } = $props();

  const LABELS: [JoyDir, number, number][] = [
    ['N', 50, 9], ['NE', 85, 15], ['E', 92, 50], ['SE', 85, 85], ['S', 50, 92], ['SW', 15, 85], ['W', 8, 50], ['NW', 15, 15],
  ];
  const BY_OCTANT: Record<string, JoyDir> = { 0: 'E', 1: 'SE', 2: 'S', 3: 'SW', 4: 'W', '-4': 'W', '-3': 'NW', '-2': 'N', '-1': 'NE' };

  let pad: HTMLDivElement;
  let width = $state(132);
  let drag: { moved: boolean } | null = null;
  const dir = $derived(JOY[engine.ui.joy]);

  function move(e: PointerEvent) {
    const r = pad.getBoundingClientRect();
    const dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    if (Math.hypot(dx, dy) < r.width * 0.2) return;
    drag!.moved = true;
    engine.setJoy(BY_OCTANT[Math.round(Math.atan2(dy, dx) / (Math.PI / 4))]);
  }
</script>

<div class="col">
  <div
    class="joy"
    bind:this={pad}
    bind:clientWidth={width}
    role="slider"
    tabindex="-1"
    aria-label="Joystick : couleur de l'accord"
    aria-valuetext={dir.lbl || 'centre'}
    aria-valuenow={0}
    onpointerdown={(e) => {
      e.preventDefault();
      engine.initAudio();
      pad.setPointerCapture(e.pointerId);
      drag = { moved: false };
      move(e);
    }}
    onpointermove={(e) => drag && move(e)}
    onpointerup={() => { if (drag && !drag.moved) engine.setJoy('C'); drag = null; }}
    onpointercancel={() => (drag = null)}
  >
    {#each LABELS as [d, x, y] (d)}
      <span class="lbl" class:on={engine.ui.joy === d} style:left="{x}%" style:top="{y}%">{JOY[d].lbl}</span>
    {/each}
    <div class="stick" style:transform="translate({dir.x * width * 0.26}px, {dir.y * width * 0.26}px)"></div>
  </div>
  <div class="hint">TIRER · CLIC = CENTRE</div>
</div>

<style>
  .col { display: flex; flex-direction: column; align-items: center; gap: 6px; }
  .joy {
    position: relative;
    width: 132px;
    height: 132px;
    border-radius: 50%;
    background: radial-gradient(circle at 50% 45%, rgba(0, 0, 0, 0.05), rgba(0, 0, 0, 0.35) 70%);
    box-shadow: inset 0 3px 8px rgba(0, 0, 0, 0.55), 0 1px 0 rgba(255, 255, 255, 0.2);
    touch-action: none;
    cursor: grab;
  }
  .lbl {
    position: absolute;
    font-size: 10px;
    font-weight: 700;
    color: var(--ink-dim);
    transform: translate(-50%, -50%);
    pointer-events: none;
    white-space: nowrap;
  }
  .lbl.on { color: var(--accent); }
  .stick {
    position: absolute;
    left: 50%;
    top: 50%;
    width: 52px;
    height: 52px;
    margin: -26px 0 0 -26px;
    border-radius: 50%;
    background: radial-gradient(circle at 40% 35%, #5b5f63, #1c1e20 70%);
    box-shadow: 0 6px 10px rgba(0, 0, 0, 0.6), inset 0 2px 2px rgba(255, 255, 255, 0.25);
    transition: transform 0.09s ease-out;
    pointer-events: none;
  }
  .stick::after {
    content: '';
    position: absolute;
    inset: 14px;
    border-radius: 50%;
    background: radial-gradient(circle at 45% 40%, #3a3d41, #121314);
    box-shadow: inset 0 1px 2px rgba(0, 0, 0, 0.8);
  }
  .hint { font-size: 10px; color: var(--ink-dim); letter-spacing: 0.06em; }
  @container (max-width: 520px) {
    .joy { width: 104px; height: 104px; }
    .stick { width: 42px; height: 42px; margin: -21px 0 0 -21px; }
    .stick::after { inset: 11px; }
    .lbl { font-size: 9px; }
  }
  @container (max-width: 400px) {
    .joy { width: 92px; height: 92px; }
    .stick { width: 38px; height: 38px; margin: -19px 0 0 -19px; }
    .stick::after { inset: 10px; }
    .hint { display: none; }
  }
    @media (prefers-reduced-motion: reduce) { .stick { transition: none; } }
</style>
