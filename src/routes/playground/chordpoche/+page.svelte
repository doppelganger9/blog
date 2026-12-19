<script lang="ts">
  // ChordPoche : synthé d'accords de poche façon HiChord, en Svelte 5 natif.
  // Instrument : src/lib/components/chordpoche/ (interface) et src/lib/chordpoche/ (théorie, sons, moteur).
  // PWA : manifeste dédié (static/playground/chordpoche.webmanifest, choisi par +layout.svelte)
  // et service worker limité à cette page (static/playground/chordpoche-sw.js).
  import { onMount } from 'svelte';
  import { dev } from '$app/environment';
  import ChordPoche from '#lib/components/chordpoche/ChordPoche.svelte';
  import { workletUrl } from '#lib/chordpoche/engine.svelte.ts';

  const SW_URL = '/playground/chordpoche-sw.js';
  const SW_SCOPE = '/playground/chordpoche';

  let installPrompt: (Event & { prompt(): Promise<void> }) | null = $state(null);
  let offlineReady = $state(false);
  let isIOS = $state(false);
  let standalone = $state(false);

  onMount(() => {
    isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    standalone = matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true;
    registerServiceWorker();
    const onInstallPrompt = (e: Event) => { e.preventDefault(); installPrompt = e as typeof installPrompt; };
    const onInstalled = () => (installPrompt = null);
    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    return () => {
      window.removeEventListener('beforeinstallprompt', onInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
    };
  });

  async function registerServiceWorker() {
    // en dev, Vite sert des modules non hachés : pas de service worker pour ne pas servir du code périmé
    if (dev || !('serviceWorker' in navigator)) return;
    try {
      await navigator.serviceWorker.register(SW_URL, { scope: SW_SCOPE });
      const registration = await navigator.serviceWorker.ready;
      if (!navigator.serviceWorker.controller) {
        // première visite : on attend que le service worker prenne la main (clients.claim)
        await new Promise((resolve) => navigator.serviceWorker.addEventListener('controllerchange', resolve, { once: true }));
      }
      // les fichiers déjà chargés avant que le service worker ne contrôle la page, plus le worklet de
      // capture audio, qui n'est chargé qu'au premier son : il doit être en cache avant de passer hors ligne
      const urls = [location.pathname, workletUrl, ...performance.getEntriesByType('resource').map((r) => r.name)]
        .filter((url) => new URL(url, location.href).origin === location.origin);
      await new Promise((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = resolve; // le service worker répond une fois les fichiers en cache
        registration.active!.postMessage({ type: 'CACHE_URLS', urls }, [channel.port2]);
      });
      offlineReady = true;
    } catch (e) {
      console.warn('Service worker non enregistré', e);
    }
  }

  async function install() {
    await installPrompt?.prompt();
    installPrompt = null;
  }
</script>

<svelte:head>
  <title>ChordPoche — synthé d'accords de poche | Playground</title>
  <meta name="description" content="Un synthé d'accords de poche dans le navigateur, inspiré du HiChord : 7 boutons, joystick, arpégiateur, batterie, looper, vocoder, MIDI." />
  <meta name="theme-color" content="#2c4537" />
</svelte:head>

<h1>🎹 ChordPoche</h1>
<p>
  Un clin d'œil au <a href="https://hichord.shop" target="_blank" rel="noopener">HiChord</a>, ce petit synthé d'accords
  en aluminium : sept boutons pour les sept accords de la gamme, un joystick qui les colore (7e, 9e, sus, majeur⇄mineur…),
  et tout le reste en Web Audio, sans dépendance.
</p>
<p class="tips">
  Clavier : <kbd>1</kbd>…<kbd>7</kbd> (ou <kbd>Q</kbd><kbd>S</kbd><kbd>D</kbd><kbd>F</kbd><kbd>G</kbd><kbd>H</kbd><kbd>J</kbd>),
  flèches pour le joystick, <kbd>B</kbd> pour la boîte à rythmes, <kbd>R</kbd> pour le looper.
</p>

<ChordPoche />

<footer class="pwa">
  {#if installPrompt}
    <button type="button" onclick={install}>⬇️ Installer l'application</button>
  {:else if isIOS && !standalone}
    <p>Pour l'installer : bouton <strong>Partager</strong> puis <strong>Sur l'écran d'accueil</strong>.</p>
  {/if}
  {#if offlineReady}
    <p class="meta">✓ Disponible hors ligne</p>
  {/if}
</footer>

<style>
  .tips { font-size: 0.9em; opacity: 0.85; }
  kbd {
    border: 1px solid currentColor;
    border-bottom-width: 2px;
    border-radius: 4px;
    padding: 0 4px;
    font-size: 0.85em;
  }
  .pwa { margin-top: 1em; text-align: center; }
  .pwa button {
    font: inherit;
    padding: 0.6em 1.1em;
    border: 0;
    border-radius: 999px;
    background: #2c4537;
    color: #fff;
    cursor: pointer;
  }
  .meta { font-size: 0.85em; opacity: 0.7; }
</style>
