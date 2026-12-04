<script lang="ts">
  import { onDestroy } from 'svelte';
  import { beatInterval, playBeat, type MetronomeState } from '#lib/metronome.ts';

  let bpm = $state(80);
  let startBpm = $state(80); // tempo at the last start, for "Reset BPM" (POU-5)
  let timeSignature = $state(4);
  let tempoStep = $state(5);
  let stepEveryXMeasures = $state(4);
  let maxBpm = $state(200);
  let mute = $state(false);
  let isRunning = $state(false);
  let currentBeat = $state(0); // beat being played, 0 = downbeat
  let measureCount = $state(0);
  let pulse = $state(0); // changes at every beat to restart the animation
  let machine: MetronomeState = { bpm: 80, beat: 0, measures: 0 };
  let timeout: ReturnType<typeof setTimeout> | undefined;

  function playSound(path: string) {
    if (mute) return;
    const audio = new Audio(path);
    audio.play().catch(() => {});
  }

  function tick() {
    // the tempo typed during the run is taken into account at the next beat (POU-1)
    machine = { ...machine, bpm };
    const { played, next } = playBeat(machine, { beatsPerMeasure: timeSignature, step: tempoStep, measuresPerStep: stepEveryXMeasures, maxBpm });
    playSound(played.kind === 'accent' ? '/tap.mp3' : '/metronome.mp3');
    currentBeat = played.beat;
    pulse += 1;
    machine = next;
    measureCount = next.measures;
    bpm = next.bpm;
    timeout = setTimeout(tick, beatInterval(bpm));
  }

  function startMetronome() {
    stopMetronome();
    startBpm = bpm;
    machine = { bpm, beat: 0, measures: 0 };
    measureCount = 0;
    isRunning = true;
    tick();
  }

  function stopMetronome() {
    clearTimeout(timeout);
    isRunning = false;
  }

  function resetBpm() {
    bpm = startBpm;
  }

  onDestroy(stopMetronome);
</script>

<style>
  .page {
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    gap: 1rem;
    min-height: 80vh;
    box-sizing: border-box;
  }

  .circle {
    width: 30vmin;
    height: 30vmin;
    border-radius: 50%;
    animation: pulse var(--pulse-duration, 1s) ease-in-out;
    display: flex;
    align-items: center;
    justify-content: center;
    font-size: 5vmin;
    /* color: white; */
    font-weight: bold;
  }

  .accent {
    background: radial-gradient(circle, rgba(255, 71, 87, 0.9), rgba(255, 87, 34, 0.6));
  }


  .non-accent {
    background: radial-gradient(circle, rgba(255, 179, 71, 0.8), rgba(255, 204, 51, 0.5));
  }

  .paused {
    background: radial-gradient(circle, rgba(73, 97, 255, 0.1), rgba(93, 204, 255, 0.1));
  }

  @keyframes pulse {
    0% { transform: scale(1); opacity: 0.2; }
    50% { transform: scale(1.4); opacity: 1; }
    100% { transform: scale(1); opacity: 0.2; }
  }

  .controls {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
    background: rgba(255, 255, 255, 0.1);
    padding: 1rem;
    border-radius: 12px;
    /* color: #fff; */
    backdrop-filter: blur(6px);
    width: fit-content;
  }

  input, button {
    font-size: 1rem;
  }
  input.small {
    width: 4em;
  }

  .mesure {
    font-size: 1.5rem;
    margin: 0;
  }
  h1 {
    font-size: 5vw;
    margin: 0;
  }
</style>

<div class="page">
  <h1>🐙 Poupoulse 🐓 {bpm} BPM</h1>
  {#if isRunning}
    {#key pulse}
      <div
        class="circle {currentBeat === 0 ? 'accent' : 'non-accent'}"
        style={`--pulse-duration: ${60000 / bpm}ms`}
        data-beat={currentBeat + 1}
      >
        {currentBeat + 1}
      </div>
    {/key}
  {:else}
    <div class="circle paused" style="--pulse-duration: 0s;">
      <span>⏸️</span>
    </div>
  {/if}

  <p class="mesure">Mesure : {measureCount}</p>

  <div class="controls">
    <label>BPM <input type="number" bind:value={bpm} /></label>
    <label>Mesure (temps) <input type="number" bind:value={timeSignature} min="1" /></label>
    <label>Accélération (BPM) <input type="number" bind:value={tempoStep} min="0" class="small" /></label>
    <label>toutes les <input type="number" bind:value={stepEveryXMeasures} min="1" class="small" /> mesures</label>
    <label>Jusqu'à <input type="number" bind:value={maxBpm} min="20" /> BPM</label>
    <label><input type="checkbox" bind:checked={mute} /> Mute</label>
    <button onclick={isRunning ? stopMetronome : startMetronome}>
      {isRunning ? 'Stop' : 'Start'}
    </button>
    <button onclick={resetBpm}>Reset BPM ({startBpm})</button>
  </div>
</div>
