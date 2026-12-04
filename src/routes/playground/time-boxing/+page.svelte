<script lang="ts">
  import { onMount, onDestroy } from 'svelte';
  import { SoundBank, animationLoop } from '#lib/audio.ts';
  import { Speech } from '#lib/speech.js';
  import { Timer } from '#lib/chrono.ts';
  import FallingEmojis from '#lib/components/FallingEmojis.svelte';

  let speech: Speech;
  let timer: Timer;
  let progress = 0;
  let timerFinished = false;

  interface Timebox {
    name: string;
    duration: number;
    enableSpeech: boolean;
  };

  let timebox: Timebox = {
    name:'5 second test',
    duration: 5000,
    enableSpeech: true,
  };

  // gong played on start and end; the context is unlocked by the click on Start (TR-3)
  const sounds = new SoundBank({ gong: '/gong.mp3' });
  let stopLoop: (() => void) | undefined;
  let left = false; // the page was left: no more sound nor speech (TR-4)

  async function startTimeBox() {
    stopLoop?.();
    await sounds.unlock();
    timerFinished = false;
    if (timebox.enableSpeech) {
      sounds.play('gong');
      await speech.utterAndWaitUntilFinished('starting time box!');
      if (left) return;
    }
    timer = new Timer({
      perf: window.performance,
      duration: timebox.duration || 5000,
    });
    timer.start();
    stopLoop = animationLoop(
      () => {
        const running = timer.update();
        progress = +timer.elapsed / +timer.duration;
        return running;
      },
      async () => {
        if (timebox.enableSpeech) {
          sounds.play('gong');
          await speech.utterAndWaitUntilFinished('time box ended!');
        }
        if (!left) timerFinished = true;
        // TODO: only let X emojis fall as part of the animation instead of brutally ending it!
      },
    );
  }

  onMount(() => {
    speech = new Speech({synth: globalThis.speechSynthesis, rate:1, pitch:1, lang:'en-US', volume:10});
    sounds.load();
  });
  onDestroy(() => {
    left = true;
    stopLoop?.();
    sounds.close();
    globalThis.speechSynthesis?.cancel();
  });
</script>

<style>
h1 {
  color: violet;
}
progress {
  width: 100%;
}
input {
  border: none;
  border-bottom: 2px solid magenta;
  padding: .5em;
  font-size: 1em;
  color: magenta;
}
button {
  border: 2px solid magenta;
  border-radius: 5px;
  padding: 1em 2em;
  margin: 1em auto;
  display: block;
  background: aquamarine;
  font-family: "Merriweather";
  color: magenta;
  font-weight: 900;
  font-size: 1em;
  box-shadow: 0 9px magenta;
}
button:active {
  background-color:rgb(53, 165, 127);/* rgb(144, 26, 144);*/
  box-shadow: 0 5px rgb(144, 26, 144);
  border-color: rgb(144, 26, 144);
  color: rgb(255, 155, 255);
  transform: translateY(4px);
}
button:focus {outline:0;}
input:focus {outline:0;}

</style>

<h1>Time Boxing 💥⏱🥊💥</h1>
<p>Fighting time dilation by setting clear expectations on the duration of an activity.</p>
<p>The idea behind this pun is to provide a simple web application to time-box a meeting or workshop or your agile rituals.</p>
<p>The content is open sourced on Github</p>

<h2>Time-Box?</h2>
<p>What is a <a href="https://en.wikipedia.org/wiki/Timeboxing">time-box</a>?</p>
<p>It is a time management technique where you allocate a certain amount of time for an activity. No more, no less.</p>
<p>It helps avoid perfectionnism, and enhances creativity and focus given the sense of urgency</p>
<h2>Parkinson's Law</h2>
<p>Also helps to fight <a href="https://en.wikipedia.org/wiki/Parkinson%27s_law">Parkinson's Law</a>:</p>
<blockquote>work expands so as to fill the time available for its completion</blockquote>

<h2>The Time-Boxer</h2>
<ol>
<li>Now that all of this is said, tell us about the kind of activity you want to time-box? <input type="text" bind:value={timebox.name}/></li>
<li>How much time will the time-box be? <input type="text" bind:value={timebox.duration}/></li>
<li>Do you want me to tell you when time passes using speech synthesis? <input type="checkbox" bind:checked={timebox.enableSpeech}/></li>
</ol>
<p><button on:click={startTimeBox}>Start the time-box!</button></p>
{#if progress && !timerFinished}
<p>Here is a progress bar that will visually remind you of the elapsed time, and left time.</p>
<progress value="{progress}"></progress>
{/if}
{#if timerFinished}
<FallingEmojis />
{/if}
