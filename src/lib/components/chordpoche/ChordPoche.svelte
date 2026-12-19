<script lang="ts">
  // ChordPoche : synthé d'accords de poche façon HiChord. L'appareil (écran, joystick, fonctions, looper,
  // molette, 7 boutons d'accords) et ses réglages ; tout le son est dans #lib/chordpoche/engine.svelte.ts.
  import { onMount } from 'svelte';
  import { ChordPocheEngine } from '#lib/chordpoche/engine.svelte.ts';
  import { JOY, dirFromXY } from '#lib/chordpoche/theory.ts';
  import Oled from './Oled.svelte';
  import Joystick from './Joystick.svelte';
  import Knob from './Knob.svelte';
  import ChordPocheSettings from './ChordPocheSettings.svelte';

  const engine = new ChordPocheEngine();
  const ui = engine.ui;
  let help = $state(false);

  onMount(() => {
    engine.restore();
    // poignée pour les tests e2e et la console (ex. : chordpoche.loopInfo)
    (window as any).chordpoche = engine;
    return () => {
      engine.destroy();
      delete (window as any).chordpoche;
    };
  });

  const FNS = [
    { label: 'MODE', title: 'Mode (maintenir + bouton 1‑7 : choix direct)' },
    { label: 'SON', title: 'Son (maintenir + bouton 1‑7 : choix direct)' },
    { label: 'TON', title: 'Tonalité +1 demi-ton (maintenir + bouton 1‑7 : gamme)' },
  ];
  const KEYMAP: Record<string, number> = {
    Digit1: 0, Digit2: 1, Digit3: 2, Digit4: 3, Digit5: 4, Digit6: 5, Digit7: 6,
    KeyA: 0, KeyS: 1, KeyD: 2, KeyF: 3, KeyG: 4, KeyH: 5, KeyJ: 6, // rangée de repos (Q S D F G H J en AZERTY)
  };
  const FNKEYS: Record<string, number> = { Digit8: 0, Digit9: 1, Digit0: 2 };
  const kbDown = new Set<string>();

  function onKeydown(e: KeyboardEvent) {
    const target = e.target as HTMLElement;
    if (target.closest('input, select, textarea, [contenteditable]') || e.metaKey || e.ctrlKey || e.altKey) return;
    const c = e.code;
    if (c in KEYMAP) {
      e.preventDefault();
      if (!kbDown.has(c)) { kbDown.add(c); engine.press(KEYMAP[c]); }
      return;
    }
    if (e.repeat) return;
    if (c in FNKEYS) { engine.fnDown(FNKEYS[c]); return; }
    const J = JOY[ui.joy];
    let { x, y } = J;
    switch (c) {
      case 'ArrowUp': y = y === -1 ? 0 : -1; break;
      case 'ArrowDown': y = y === 1 ? 0 : 1; break;
      case 'ArrowLeft': x = x === -1 ? 0 : -1; break;
      case 'ArrowRight': x = x === 1 ? 0 : 1; break;
      case 'Space': case 'Numpad5': e.preventDefault(); engine.initAudio(); engine.setJoy('C'); return;
      case 'KeyR': engine.recPress(); return;
      case 'KeyP': engine.playPress(); return;
      case 'KeyU': engine.undoPress(); return;
      case 'KeyB': engine.toggleBeat(); return;
      default: return;
    }
    e.preventDefault();
    engine.initAudio();
    engine.setJoy(dirFromXY(x, y));
  }

  function onKeyup(e: KeyboardEvent) {
    const c = e.code;
    if (kbDown.delete(c) && c in KEYMAP) engine.release(KEYMAP[c]);
    if (c in FNKEYS) engine.fnUp(FNKEYS[c]);
  }

  function releaseEverything() {
    kbDown.clear();
    engine.releaseAll();
  }

  // bouton ↶ : appui court = annuler la dernière couche, appui long = tout effacer
  let undoTimer = 0;
  function undoDown() { undoTimer = window.setTimeout(() => { undoTimer = 0; engine.clearLoop(); }, 700); }
  function undoUp() { if (undoTimer) { clearTimeout(undoTimer); undoTimer = 0; engine.undoPress(); } }

  // capture du pointeur : le bouton reste « enfoncé » même si le doigt glisse en dehors
  function keyDown(e: PointerEvent, i: number) {
    e.preventDefault();
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    if (!ui.down[i]) engine.press(i);
  }
  function keyUp(i: number) { if (ui.down[i]) engine.release(i); }

  function onScreen() {
    if (engine.mode === 'ear') { engine.initAudio(); engine.earReplay(); }
    else help = true;
  }
</script>

<svelte:window onkeydown={onKeydown} onkeyup={onKeyup} onblur={releaseEverything} />
<svelte:document onvisibilitychange={() => document.hidden && releaseEverything()} />

<div class="cp" data-theme={engine.settings.theme}>
  <section class="device" aria-label="Instrument ChordPoche">
    <div class="row1">
      <Oled {engine} onclick={onScreen} />
      <Joystick {engine} />
    </div>

    <div class="row2">
      {#each FNS as fn, n (fn.label)}
        <button
          type="button"
          class="fn"
          class:down={ui.fnDown === n}
          title={fn.title}
          onpointerdown={(e) => { e.preventDefault(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); engine.fnDown(n); }}
          onpointerup={() => engine.fnUp(n)}
          onpointercancel={() => (ui.fnDown = -1)}
        >{fn.label}</button>
      {/each}
      <div class="spacer"></div>
      <button type="button" class="fn rec" class:armed={ui.recording} title="Looper : enregistrer / superposer (R)" aria-label="Enregistrer" onclick={() => engine.recPress()}>●</button>
      <button type="button" class="fn" title="Looper : lecture / stop (P)" aria-label={ui.playing ? 'Stop' : 'Lecture'} onclick={() => engine.playPress()}>{ui.playing ? '■' : '▶'}</button>
      <button type="button" class="fn" title="Looper : annuler la dernière couche (U) — maintenir : tout effacer" aria-label="Annuler" onpointerdown={undoDown} onpointerup={undoUp}>↶</button>
      <button type="button" class="fn" class:on={ui.beatOn} title="Boîte à rythmes (B)" onclick={() => engine.toggleBeat()}>BEAT</button>
      <div class="leds" aria-hidden="true">
        {#each { length: 6 } as _, i (i)}
          <i class="led" class:on={i < ui.layers} class:rec={ui.recording && i === ui.layers}></i>
        {/each}
      </div>
      <Knob {engine} />
    </div>

    <div class="keys">
      {#each engine.keyLabels as k, i (i)}
        <button
          type="button"
          class="key"
          class:down={ui.down[i]}
          aria-label="Bouton {i + 1} : {k.sub}"
          onpointerdown={(e) => keyDown(e, i)}
          onpointerup={() => keyUp(i)}
          onpointercancel={() => keyUp(i)}
          onlostpointercapture={() => keyUp(i)}
          oncontextmenu={(e) => e.preventDefault()}
        ><b>{k.top}</b><span>{k.sub}</span></button>
      {/each}
    </div>
    <div class="brand">CHORDPOCHE</div>
  </section>

  <ChordPocheSettings {engine} bind:help />
</div>

<style>
  .cp {
    --body-a: #4a6d57; --body-b: #2c4537; --body-edge: #1c2c23; --ink: #e9f1ea; --ink-dim: #a9bfaf;
    --key: #f1eee4; --key-ink: #22302a; --key-shadow: #9b978a; --accent: #ffb347; --rec: #ff5a4f; --oled: #7dfcff;
    container-type: inline-size;
    color: #e8ece9;
    background: radial-gradient(1200px 600px at 50% -10%, #24302a, #121614);
    border-radius: 22px;
    padding: 14px;
    font: 15px/1.45 system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif;
  }
  .cp[data-theme='noir'] { --body-a: #3a3d40; --body-b: #1d1f21; --body-edge: #0d0e0f; --key: #2b2e31; --key-ink: #f2f2f2; --key-shadow: #000; --ink-dim: #9aa0a6; }
  .cp[data-theme='argent'] { --body-a: #e4e6e8; --body-b: #a9adb1; --body-edge: #80858a; --ink: #1d2328; --ink-dim: #4b545c; --key: #2a2f33; --key-ink: #f5f5f5; --key-shadow: #000; }
  .cp[data-theme='creme'] { --body-a: #f3e9d2; --body-b: #d8c7a3; --body-edge: #a8956e; --ink: #3a2f22; --ink-dim: #6d5d48; --key: #c4553b; --key-ink: #fff7ea; --key-shadow: #7a2f1f; }
  .cp[data-theme='cosmos'] { --body-a: #3c5aa8; --body-b: #1d2f66; --body-edge: #101a3d; --key: #e8ecff; --key-ink: #1d2f66; --key-shadow: #8a93c0; }

  .device {
    position: relative;
    max-width: 640px;
    margin: 0 auto;
    padding: 18px 18px 20px;
    border-radius: 30px;
    color: var(--ink);
    background:
      repeating-linear-gradient(90deg, rgba(255, 255, 255, 0.025) 0 1px, transparent 1px 3px),
      linear-gradient(160deg, var(--body-a), var(--body-b));
    box-shadow: inset 0 2px 0 rgba(255, 255, 255, 0.25), inset 0 -3px 0 rgba(0, 0, 0, 0.25), 0 0 0 2px var(--body-edge), 0 24px 50px rgba(0, 0, 0, 0.55);
    user-select: none;
    -webkit-user-select: none;
    touch-action: none;
  }
  .row1 { display: flex; gap: 16px; align-items: stretch; }
  .row2 { display: flex; align-items: center; gap: 8px; margin: 16px 2px 14px; }
  .spacer { flex: 1; }
  .fn {
    flex: none;
    min-width: 52px;
    padding: 0 8px;
    white-space: nowrap;
    height: 34px;
    border: 0;
    border-radius: 10px;
    font: 700 11px/1 system-ui, sans-serif;
    letter-spacing: 0.08em;
    color: var(--ink);
    cursor: pointer;
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.14), rgba(0, 0, 0, 0.12));
    box-shadow: 0 3px 0 rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.25);
  }
  .fn:active, .fn.down { transform: translateY(2px); box-shadow: 0 1px 0 rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.2); }
  .fn.rec { color: #fff; background: linear-gradient(180deg, #e2574d, #a8342c); }
  .fn.rec.armed { animation: blink 0.6s steps(2) infinite; }
  .fn.on { color: #111; background: linear-gradient(180deg, #ffd18a, #e39a33); }
  @keyframes blink { 50% { filter: brightness(1.6); } }
  .leds { display: flex; gap: 4px; }
  .led { width: 8px; height: 8px; border-radius: 50%; background: rgba(0, 0, 0, 0.35); box-shadow: inset 0 1px 1px rgba(0, 0, 0, 0.5); }
  .led.on { background: #8dff9e; box-shadow: 0 0 6px #8dff9e; }
  .led.rec { background: var(--rec); box-shadow: 0 0 6px var(--rec); }

  .keys { display: grid; grid-template-columns: repeat(7, minmax(0, 1fr)); gap: 9px; }
  .key {
    aspect-ratio: 1 / 1.12;
    border: 0;
    border-radius: 18px;
    padding: 4px 2px;
    cursor: pointer;
    color: var(--key-ink);
    background: linear-gradient(180deg, color-mix(in srgb, var(--key) 92%, #fff), var(--key));
    box-shadow: 0 5px 0 var(--key-shadow), 0 8px 12px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.6);
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 2px;
    touch-action: none;
    transition: transform 0.04s, box-shadow 0.04s;
  }
  .key b { font: 800 15px/1 system-ui, sans-serif; }
  .key span { font: 600 11px/1.1 system-ui, sans-serif; opacity: 0.75; max-width: 100%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
  .key.down { transform: translateY(4px); box-shadow: 0 1px 0 var(--key-shadow), 0 2px 4px rgba(0, 0, 0, 0.35), inset 0 1px 0 rgba(255, 255, 255, 0.5); filter: brightness(0.95); }
  .brand { position: absolute; right: 22px; bottom: 4px; font: 800 9px/1 system-ui, sans-serif; letter-spacing: 0.3em; color: var(--ink-dim); opacity: 0.6; }

  /* les LED des couches sont aussi sur l'écran : on les retire dès que la place manque */
  @container (max-width: 660px) { .leds { display: none; } }
  @container (max-width: 520px) {
    .device { padding: 12px 10px 16px; border-radius: 24px; }
    .row1 { gap: 10px; }
    .row2 { gap: 5px; margin: 12px 0; }
    .fn { min-width: 0; padding: 0 7px; height: 32px; font-size: 10px; letter-spacing: 0.02em; }
    .brand { display: none; }
    .keys { gap: 5px; }
    .key { border-radius: 13px; aspect-ratio: 1 / 1.55; }
    .key b { font-size: 13px; }
    .key span { font-size: 9.5px; }
  }
  @container (max-width: 400px) {
    .cp { padding: 8px; }
    .row2 { gap: 4px; }
    .fn { padding: 0 5px; height: 30px; font-size: 9px; }
    .key { padding: 4px 0; }
    .key span { font-size: 8.5px; }
  }
  @media (prefers-reduced-motion: reduce) {
    .fn.rec.armed { animation: none; }
    .key { transition: none; }
  }
</style>
