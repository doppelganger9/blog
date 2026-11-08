<script lang="ts">
  import { onMount } from 'svelte';
  import { fitFontSize } from '#lib/bigText.ts';
  import { SEQUENCES } from '#lib/planningSequences.ts';

  // A text in huge letters: a planning poker card shown on a phone, a sign at a concert...
  let text = $state('1');
  let hidden = $state(false); // card face down until revealed (DEMO-13)
  let sequence = $state('fibonacci');
  let w = $state(0);
  let h = $state(0);
  let box: HTMLDivElement | undefined = $state();
  let wakeLock: { release(): Promise<void> } | null = null;

  const size = $derived(fitFontSize(w - 20, h, hidden ? '?' : text));

  // Random CSS texture on each visit (replaces source.unsplash.com/featured, shut down in 2024).
  const PATTERNS = [
    (a, b, c, n) => `repeating-linear-gradient(${n * 3}deg, ${a} 0 12px, ${b} 12px 24px, ${c} 24px 36px)`,
    (a, b, c, n) => `repeating-conic-gradient(from ${n}deg, ${a} 0 25%, ${b} 0 50%) 0 0 / ${24 + n % 40}px ${24 + n % 40}px, ${c}`,
    (a, b, c, n) => `radial-gradient(circle, ${a} 25%, transparent 26%) 0 0 / ${16 + n % 24}px ${16 + n % 24}px, radial-gradient(circle, ${b} 25%, transparent 26%) ${8 + n % 12}px ${8 + n % 12}px / ${16 + n % 24}px ${16 + n % 24}px, ${c}`,
    (a, b, c, n) => `repeating-radial-gradient(circle at ${n % 100}% ${(n * 7) % 100}%, ${a} 0 10px, ${b} 10px 20px, ${c} 20px 30px)`,
    (a, b, c, n) => `linear-gradient(${n}deg, ${a}, transparent 70%), repeating-linear-gradient(${n + 90}deg, ${b} 0 2px, ${c} 2px 14px)`,
  ];
  let texture = $state(PATTERNS[0]('hsl(280 70% 45%)', 'hsl(200 70% 45%)', 'hsl(20 70% 55%)', 45));

  onMount(() => {
    const random = (max: number) => Math.floor(Math.random() * max);
    const hue = random(360);
    const color = (shift: number, light: number) => `hsl(${(hue + shift) % 360} ${50 + random(40)}% ${light}%)`;
    const pattern = PATTERNS[random(PATTERNS.length)];
    texture = pattern(color(0, 35 + random(20)), color(120 + random(60), 40 + random(20)), color(220 + random(60), 50 + random(20)), random(180));
    const fromUrl = new URLSearchParams(location.hash.slice(1)).get('texte');
    if (fromUrl) text = fromUrl;
    const keepAwake = () => (document.fullscreenElement ? lockScreen() : releaseScreen());
    document.addEventListener('fullscreenchange', keepAwake);
    return () => {
      document.removeEventListener('fullscreenchange', keepAwake);
      releaseScreen();
    };
  });

  // the screen stays on while the card is shown full screen (DEMO-14)
  async function lockScreen() {
    try { wakeLock = await (navigator as any).wakeLock?.request('screen'); } catch { wakeLock = null; }
  }
  function releaseScreen() {
    wakeLock?.release().catch(() => {});
    wakeLock = null;
  }

  async function showCard(value: string) {
    text = value;
    hidden = true;
    history.replaceState(null, '', `#texte=${encodeURIComponent(value)}`);
    try { await box?.requestFullscreen(); } catch { /* not allowed: the card stays in the page */ }
  }

  function reveal() {
    hidden = false;
  }
</script>

<h1>Big Text</h1>
<p class="help">
  Type a text, or pick a planning poker card: it is shown face down full screen, double-tap (or press Enter) to reveal it
  to everyone at the same time.
</p>

<div class="cards">
  <select aria-label="Card sequence" bind:value={sequence}>
    {#each Object.keys(SEQUENCES) as name}<option value={name}>{name}</option>{/each}
  </select>
  {#each SEQUENCES[sequence] as value}
    <button class="card" onclick={() => showCard(value)}>{value}</button>
  {/each}
</div>

<div
  class="image-container"
  style="background: {texture};"
  bind:this={box}
  bind:clientWidth={w}
  bind:clientHeight={h}
  ondblclick={reveal}
  role="presentation"
>
  {#if hidden}
    <!-- a single tap does nothing, so that the card is not revealed by accident -->
    <div
      class="text face-down"
      style="font-size: {size}px; line-height: {h}px"
      role="button"
      tabindex="0"
      aria-label="Reveal the card (double-tap or Enter)"
      ondblclick={reveal}
      onkeydown={(e) => e.key === 'Enter' && reveal()}
    >?</div>
  {:else}
    <input type="text" class="text" aria-label="Big text" style="font-size: {size}px" bind:value={text} />
  {/if}
</div>

<style>
  .help { margin-top: 0; }
  .cards { display: flex; flex-wrap: wrap; gap: 0.4rem; margin-bottom: 0.8rem; align-items: center; }
  .card { min-width: 2.6rem; padding: 0.4rem 0.6rem; font-size: 1.1rem; font-weight: bold; border-radius: 6px; border: 2px solid #333; background: white; cursor: pointer; }
  .image-container {
    position: relative; /* Needed to position the cutout text in the middle of the image */
    height: 70vh;
    width: 100%;
    padding: 0;
    margin: 0;
  }
  .image-container:fullscreen { height: 100vh; }
  .text {
    font-family: sans-serif;
    background-color: white;
    color: black;
    font-weight: bold;
    margin: 0;
    padding: 10px;
    width: 100%;
    height: 100%;
    box-sizing: border-box;
    border: none;
    text-align: center;
    position: absolute;
    inset: 0;
    mix-blend-mode: screen; /* This makes the cutout text possible */
  }
  .face-down { cursor: pointer; user-select: none; }
</style>
