<script lang="ts">
  // Écran OLED de ChordPoche : canevas basse définition agrandi en pixels nets, redessiné à chaque image.
  import { onMount } from 'svelte';
  import { MODES, SCALES, SOUNDS, MAX_LAYERS, type ChordPocheEngine } from '#lib/chordpoche/engine.svelte.ts';
  import { JOY, ROMAN, noteName } from '#lib/chordpoche/theory.ts';

  let { engine, onclick }: { engine: ChordPocheEngine; onclick?: () => void } = $props();
  let canvas: HTMLCanvasElement;

  onMount(() => {
    const g = canvas.getContext('2d')!;
    let raf = 0;
    const draw = () => {
      raf = requestAnimationFrame(draw);
      const W = canvas.width, H = canvas.height, s = engine.settings, ui = engine.ui, now = performance.now();
      const C = getComputedStyle(canvas).getPropertyValue('--oled').trim() || '#7dfcff';
      g.fillStyle = '#000';
      g.fillRect(0, 0, W, H);
      g.fillStyle = g.strokeStyle = C;
      g.textBaseline = 'top';
      g.font = 'bold 10px ui-monospace,Menlo,monospace';
      g.fillText(MODES[s.mode].name, 4, 3);
      const ks = noteName(s.key, s.notation) + ' ' + SCALES[s.scale].name;
      g.textAlign = 'right';
      g.fillText(ks.length > 20 ? ks.slice(0, 19) + '…' : ks, W - 4, 3);
      g.textAlign = 'left';
      g.fillRect(0, 15, W, 1);
      // accord : la police rétrécit jusqu'à ce que le nom tienne
      const label = ui.label || engine.idleLabel;
      let fs = 34;
      const font = () => (g.font = `bold ${fs}px ui-sans-serif,system-ui,sans-serif`);
      font();
      while (g.measureText(label).width > W - 46 && fs > 14) { fs -= 2; font(); }
      g.fillText(label, 6, 22 + (34 - fs) / 2);
      g.font = 'bold 10px ui-monospace,Menlo,monospace';
      g.fillText(engine.mode === 'ear' ? ui.earMsg + '  ' + ui.sub : ui.sub || ROMAN[0], 6, 60);
      // mini joystick
      const jx = W - 20, jy = 38;
      g.lineWidth = 1;
      g.strokeRect(jx - 13.5, jy - 13.5, 27, 27);
      g.fillRect(jx + JOY[ui.joy].x * 9 - 3, jy + JOY[ui.joy].y * 9 - 3, 6, 6);
      // barre du bas : son, tempo, couches du looper
      g.fillRect(0, H - 18, W, 1);
      g.fillText(SOUNDS[s.sound].name.toUpperCase().slice(0, 12), 4, H - 13);
      g.fillText(s.bpm + 'BPM', W - 98, H - 13);
      for (let i = 0; i < MAX_LAYERS; i++) {
        const x = W - 46 + i * 7, y = H - 12;
        const blink = ui.recording && i === ui.layers && ((now / 250) | 0) % 2;
        if (i < ui.layers || blink) g.fillRect(x, y, 5, 6);
        else g.strokeRect(x + 0.5, y + 0.5, 4, 5);
      }
      const p = engine.loopProgress;
      if (p) g.fillRect(0, H - 2, W * p, 2);
      if (engine.pulsing && now < engine.flash.until) {
        g.beginPath();
        g.arc(W - 6, 24, engine.flash.big ? 3 : 2, 0, 7);
        g.fill();
      }
      if (now < ui.toastUntil) {
        g.font = 'bold 13px ui-monospace,Menlo,monospace';
        const w = Math.min(W - 16, g.measureText(ui.toast).width + 16);
        g.fillRect((W - w) / 2, H / 2 - 13, w, 24);
        g.fillStyle = '#000';
        g.textAlign = 'center';
        g.fillText(ui.toast, W / 2, H / 2 - 7);
        g.textAlign = 'left';
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  });
</script>

<button class="bezel" type="button" {onclick} title="Écran (mode Écoute : réécouter l'accord)">
  <canvas bind:this={canvas} width="192" height="96" aria-label="Écran : {engine.ui.label || engine.idleLabel}"></canvas>
</button>

<style>
  .bezel {
    flex: 1;
    min-width: 0;
    border: 0;
    padding: 10px;
    background: #050706;
    border-radius: 14px;
    box-shadow: inset 0 2px 6px rgba(0, 0, 0, 0.9), 0 1px 0 rgba(255, 255, 255, 0.18);
    cursor: pointer;
  }
  canvas {
    display: block;
    width: 100%;
    aspect-ratio: 2 / 1;
    image-rendering: pixelated;
    border-radius: 4px;
    background: #000;
  }
</style>
