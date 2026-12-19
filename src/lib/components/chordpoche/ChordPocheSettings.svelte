<script lang="ts">
  // Panneau de réglages de ChordPoche : harmonie, jeu, effets, micro, MIDI et aide.
  import {
    FX_NAMES, GENRES, KITS, MODES, REPEATS, SCALES, SOUNDS, type ChordPocheEngine,
  } from '#lib/chordpoche/engine.svelte.ts';
  import { THEMES, type FxId } from '#lib/chordpoche/settings.ts';
  import { NOTE_EN, noteName } from '#lib/chordpoche/theory.ts';

  let { engine, help = $bindable(false) }: { engine: ChordPocheEngine; help?: boolean } = $props();
  const s = $derived(engine.settings);
  const ui = $derived(engine.ui);
  const fxIds = Object.keys(FX_NAMES) as FxId[];
  const title = (n: string) => n.charAt(0) + n.slice(1).toLowerCase();
</script>

<div class="panel">
  <details open>
    <summary>Harmonie</summary>
    <div class="grid">
      <label>Tonalité
        <select aria-label="Tonalité" bind:value={s.key} onchange={() => engine.changed('key')}>
          {#each NOTE_EN as _, i (i)}<option value={i}>{noteName(i, s.notation)}</option>{/each}
        </select>
      </label>
      <label>Gamme
        <select aria-label="Gamme" bind:value={s.scale} onchange={() => engine.changed('scale')}>
          {#each SCALES as sc, i (i)}<option value={i}>{sc.name}</option>{/each}
        </select>
      </label>
      <label>Notation
        <select aria-label="Notation" bind:value={s.notation} onchange={() => engine.changed()}>
          <option value="en">Anglaise (C, D, E)</option>
          <option value="fr">Solfège (Do, Ré, Mi)</option>
        </select>
      </label>
      <label>Octave
        <select aria-label="Octave" bind:value={s.octave} onchange={() => engine.changed('octave')}>
          {#each [-2, -1, 0, 1, 2] as o (o)}<option value={o}>{o > 0 ? '+' + o : o}</option>{/each}
        </select>
      </label>
      <label>Renversement
        <select aria-label="Renversement" bind:value={s.inversion} onchange={() => engine.changed('inversion')}>
          <option value="auto">Auto (enchaînement doux)</option>
          <option value="0">Fondamental</option>
          <option value="1">1er</option>
          <option value="2">2e</option>
          <option value="3">3e</option>
        </select>
      </label>
      <label>Basse
        <select aria-label="Basse" bind:value={s.bass} onchange={() => engine.changed('bass')}>
          <option value="none">Aucune</option>
          <option value="root1">Fondamentale −1 oct.</option>
          <option value="root2">Fondamentale −2 oct.</option>
          <option value="fifth">Fondamentale + quinte</option>
        </select>
      </label>
    </div>
  </details>

  <details open>
    <summary>Jeu</summary>
    <div class="grid">
      <label>Mode
        <select aria-label="Mode" value={s.mode} onchange={(e) => engine.selectMode(+e.currentTarget.value)}>
          {#each MODES as m, i (m.id)}<option value={i}>{i + 1}. {title(m.name)}</option>{/each}
        </select>
      </label>
      <label>Son
        <select aria-label="Son" value={s.sound} onchange={(e) => engine.selectSound(+e.currentTarget.value)}>
          {#each SOUNDS as snd, i (snd.name)}<option value={i}>{i + 1}. {snd.name}{snd.k === 'sampler' || snd.k === 'vocoder' ? ' (micro)' : ''}</option>{/each}
        </select>
      </label>
      <label>Tempo : {s.bpm}
        <input type="range" aria-label="Tempo" min="50" max="200" bind:value={s.bpm} oninput={() => engine.changed('bpm')} />
      </label>
      <label>Arpège : motif
        <select aria-label="Arpège : motif" bind:value={s.arp} onchange={() => engine.changed('arp')}>
          <option value="up">Montant</option>
          <option value="down">Descendant</option>
          <option value="updown">Aller-retour</option>
          <option value="random">Aléatoire</option>
          <option value="pinky">Pouce-auriculaire</option>
        </select>
      </label>
      <label>Arpège : vitesse
        <select aria-label="Arpège : vitesse" bind:value={s.arpRate} onchange={() => engine.changed()}>
          <option value={4}>Noires</option>
          <option value={2}>Croches</option>
          <option value={1}>Doubles croches</option>
        </select>
      </label>
      <label>Arpège : octaves
        <select aria-label="Arpège : octaves" bind:value={s.arpOct} onchange={() => engine.changed('arpOct')}>
          {#each [1, 2, 3] as o (o)}<option value={o}>{o}</option>{/each}
        </select>
      </label>
      <label>Strum : {s.strum} ms
        <input type="range" aria-label="Strum" min="8" max="120" bind:value={s.strum} oninput={() => engine.changed()} />
      </label>
      <label>Répétition : rythme
        <select aria-label="Répétition : rythme" bind:value={s.repeat} onchange={() => engine.changed()}>
          {#each REPEATS as r, i (r.name)}<option value={i}>{r.name}</option>{/each}
        </select>
      </label>
      <label>Kit de batterie
        <select aria-label="Kit de batterie" bind:value={s.kit} onchange={() => engine.changed('kit')}>
          {#each KITS as k, i (k.name)}<option value={i}>{k.name}</option>{/each}
        </select>
      </label>
      <label>Rythme (BEAT)
        <select aria-label="Rythme (BEAT)" bind:value={s.genre} onchange={() => engine.changed()}>
          {#each GENRES as g, i (g.name)}<option value={i}>{g.name}</option>{/each}
        </select>
      </label>
      <label>Variation
        <select aria-label="Variation" bind:value={s.variation} onchange={() => engine.changed()}>
          <option value={0}>A</option>
          <option value={1}>B</option>
        </select>
      </label>
      <label>Couleur de l'appareil
        <select aria-label="Couleur de l'appareil" bind:value={s.theme} onchange={() => engine.changed()}>
          {#each THEMES as t (t.id)}<option value={t.id}>{t.name}</option>{/each}
        </select>
      </label>
    </div>
  </details>

  <details>
    <summary>Effets</summary>
    <div class="fx">
      {#each fxIds as id (id)}
        <div class="fxc">
          <header>
            <span>{FX_NAMES[id]}</span>
            <input type="checkbox" class="sw" aria-label={FX_NAMES[id]} bind:checked={s.fx[id].on}
              onchange={() => { engine.initAudio(); engine.changed('fx'); }} />
          </header>
          <input type="range" min="0" max="1" step="0.01" aria-label="Dosage {FX_NAMES[id]}" bind:value={s.fx[id].amt}
            oninput={() => { engine.initAudio(); s.fx[id].on = true; engine.changed('fx'); }} />
        </div>
      {/each}
    </div>
    <div class="row">
      <button type="button" onclick={() => engine.randomFx()}>🎲 Effets aléatoires</button>
      <button type="button" onclick={() => engine.fxOff()}>Tout couper</button>
    </div>
  </details>

  <details>
    <summary>Micro : sampler & vocoder</summary>
    <p class="note">Le <b>Sampler</b> joue un son enregistré au micro (ou importé) sur toutes les notes. Le <b>Vocoder</b> fait « chanter » ta voix sur l'accord tenu : choisis le son Vocoder, tiens un accord et parle. Au casque, c'est mieux (sinon larsen).</p>
    <div class="row">
      <button type="button" class="primary" onclick={() => engine.recordSample()}>● Enregistrer 2 s</button>
      <label class="button">Importer un fichier…
        <input type="file" accept="audio/*" hidden onchange={(e) => { const f = e.currentTarget.files?.[0]; if (f) engine.loadSampleFile(f); }} />
      </label>
      <button type="button" onclick={() => engine.selectSound(SOUNDS.findIndex((x) => x.k === 'sampler'))}>Son Sampler</button>
      <button type="button" onclick={() => engine.selectSound(SOUNDS.findIndex((x) => x.k === 'vocoder'))}>Son Vocoder</button>
    </div>
  </details>

  <details>
    <summary>MIDI (USB, DAW)</summary>
    <p class="note">Envoie chaque note jouée vers un synthé ou un DAW (Ableton, Logic, GarageBand…), et joue le son interne depuis un clavier MIDI. Accords sur le canal 1, batterie sur le canal 10. Web MIDI : Chrome, Edge, Firefox ; pas Safari.</p>
    <div class="grid">
      {#if !ui.midiEnabled}
        <div class="end"><button type="button" onclick={() => engine.enableMidi()}>Activer le MIDI</button></div>
      {/if}
      <label>Sortie
        <select aria-label="Sortie" value={ui.midiOut} onchange={(e) => engine.setMidiOut(e.currentTarget.value)} disabled={!ui.midiEnabled}>
          <option value="">— aucune —</option>
          {#each ui.midiOutputs as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
        </select>
      </label>
      <label>Entrée
        <select aria-label="Entrée" bind:value={ui.midiIn} disabled={!ui.midiEnabled}>
          <option value="">— toutes —</option>
          {#each ui.midiInputs as p (p.id)}<option value={p.id}>{p.name}</option>{/each}
        </select>
      </label>
      <label>Son interne
        <select aria-label="Son interne" bind:value={s.localOff} onchange={() => engine.changed('localOff')}>
          <option value={false}>Actif</option>
          <option value={true}>Coupé (contrôleur seul)</option>
        </select>
      </label>
    </div>
  </details>

  <details bind:open={help}>
    <summary>Mode d'emploi & raccourcis</summary>
    <table>
      <tbody>
        <tr><td><kbd>1</kbd>…<kbd>7</kbd> ou rangée <kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd><kbd>G</kbd><kbd>H</kbd><kbd>J</kbd></td><td>Les 7 accords de la gamme (I à VII). Tous sonnent bien ensemble.</td></tr>
        <tr><td><kbd>↑</kbd><kbd>↓</kbd><kbd>←</kbd><kbd>→</kbd> (combinables), <kbd>Espace</kbd></td><td>Joystick verrouillé : ↑ 7e, ↗ 9e, → sus4, ↘ add9, ↓ majeur⇄mineur, ↙ 6, ← sus2, ↖ 11e. Espace = retour au centre.</td></tr>
        <tr><td><kbd>8</kbd> <kbd>9</kbd> <kbd>0</kbd></td><td>MODE, SON, TON. Maintenir + accord = choix direct (mode, son, gamme).</td></tr>
        <tr><td><kbd>R</kbd> <kbd>P</kbd> <kbd>U</kbd> <kbd>B</kbd></td><td>Looper : enregistrer/superposer, lecture/stop, annuler · Boîte à rythmes. Couches calées à l'échantillon près{ui.captureKind === 'scriptprocessor' ? ' (sauf sur ce navigateur, sans AudioWorklet)' : ''} ; avec BEAT actif, la 1re boucle est arrondie à la mesure.</td></tr>
        <tr><td>Molette</td><td>Glisser verticalement ou faire défiler. Toucher son étiquette pour choisir : volume, réverb, delay, filtre, drive, chorus, tape, trémolo, tempo.</td></tr>
      </tbody>
    </table>
    <p class="note">Modes : Jouer, Strum, Arpège, Répétition, Mélodie (notes de la gamme, ↑↓ = octave), Drone (accord tenu), Batterie (7 fûts), Écoute (entraînement de l'oreille : touche l'écran pour réentendre).</p>
  </details>
</div>

<style>
  .panel { margin-top: 18px; display: grid; gap: 10px; }
  details { background: #1c221f; border: 1px solid #34403a; border-radius: 14px; overflow: hidden; }
  summary { cursor: pointer; padding: 12px 14px; font-weight: 650; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(160px, 100%), 1fr)); gap: 10px 14px; padding: 2px 14px 14px; }
  label { display: flex; flex-direction: column; gap: 4px; font-size: 12px; color: #9fb0a6; }
  .end { display: flex; align-items: flex-end; }
  select, button, .button {
    font: inherit;
    font-size: 14px;
    background: #252d29;
    color: #e8ece9;
    border: 1px solid #34403a;
    border-radius: 8px;
    padding: 7px 9px;
  }
  button, .button { cursor: pointer; font-size: 13px; flex-direction: row; }
  button:hover, .button:hover { border-color: #5b6e64; }
  .primary { background: #e39a33; color: #1a1206; border-color: #e39a33; font-weight: 650; }
  input[type='range'] { accent-color: #e39a33; width: 100%; }
  .fx { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(150px, 100%), 1fr)); gap: 10px; padding: 2px 14px 14px; }
  .fxc { background: #252d29; border: 1px solid #34403a; border-radius: 10px; padding: 8px 10px; }
  .fxc header { display: flex; justify-content: space-between; align-items: center; font-size: 13px; font-weight: 600; margin-bottom: 4px; }
  .sw { appearance: none; width: 34px; height: 20px; border-radius: 999px; background: #3a4540; position: relative; cursor: pointer; margin: 0; }
  .sw::after { content: ''; position: absolute; top: 2px; left: 2px; width: 16px; height: 16px; border-radius: 50%; background: #cfd8d2; transition: 0.15s; }
  .sw:checked { background: #e39a33; }
  .sw:checked::after { left: 16px; background: #fff; }
  .row { display: flex; gap: 8px; flex-wrap: wrap; padding: 0 14px 14px; }
  .note { font-size: 12.5px; color: #93a59a; padding: 0 14px 12px; margin: 0; }
  table { border-collapse: collapse; margin: 0 14px 14px; font-size: 13px; }
  td { padding: 4px 10px 4px 0; border-bottom: 1px solid #34403a; vertical-align: top; }
  kbd { background: #2b3430; border: 1px solid #45524b; border-bottom-width: 2px; border-radius: 5px; padding: 1px 5px; font: 600 12px ui-monospace, monospace; }
</style>
