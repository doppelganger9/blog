<script>
  import { onMount } from 'svelte';

  export let characters = ['💎', '💵', '💶', '💰', '💷', '💴'];
  export let numberOfFallingItems = 50;
  export let rainingTimes = 1; // infinite or number of times the same emoji will fall.
  export let speed = 1; // 1 = the original speed

  // each emoji: position in % of the viewport, size, fall speed, spin and sway
  const make = (i) => ({
    character: characters[i % characters.length],
    x: Math.random() * 100,
    y: -20 - Math.random() * 100,
    r: 0.3 + Math.random() * 0.9,
    angle: Math.random() * 360,
    spin: (Math.random() - 0.5) * 4,
    phase: Math.random() * Math.PI * 2,
    t: +rainingTimes,
  });

  let confetti = Array.from({ length: numberOfFallingItems }, (_, i) => make(i)).sort((a, b) => a.r - b.r);

  onMount(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) {
      // no animation: the emojis are shown scattered on the screen, still
      confetti = confetti.map((emoji) => ({ ...emoji, y: Math.random() * 90 }));
      return;
    }
    let frame;
    let last = performance.now();

    function loop(now) {
      const step = Math.min((now - last) / 16.7, 3) * speed; // frames of 60 Hz, whatever the screen
      last = now;
      confetti = confetti.map((emoji) => {
        emoji.y += 0.7 * emoji.r * step;
        emoji.angle += emoji.spin * step;
        emoji.phase += 0.03 * step;
        if (emoji.y > 120) {
          emoji.y = -20;
          emoji.x = Math.random() * 100;
          if (emoji.t > 0) emoji.t -= 1;
        }
        return emoji;
      }).filter((emoji) => emoji.t !== 0);
      if (confetti.length > 0) frame = requestAnimationFrame(loop);
    }

    frame = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(frame);
  });
</script>

<style>
  /* a fixed layer over the viewport: the emojis falling out of it never make the page scroll,
     and the page keeps its own scrolling (no global `overflow: hidden` on body) */
  .sky {
    position: fixed;
    inset: 0;
    overflow: hidden;
    pointer-events: none;
    z-index: 10;
  }

  span {
    position: absolute;
    left: 0;
    top: 0;
    font-size: 5vw;
    will-change: transform;
  }
</style>

<div class="sky" aria-hidden="true">
  {#each confetti as c}
    <!-- transform only (no top/left change): the browser moves them without re-layout -->
    <span style="transform: translate({c.x + Math.sin(c.phase) * 2}vw, {c.y}vh) rotate({c.angle}deg) scale({c.r})">{c.character}</span>
  {/each}
</div>
