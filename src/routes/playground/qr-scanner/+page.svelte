<script>
  // Lecteur de QR code 100 % navigateur : la caméra et le décodage restent sur l'appareil.
  // Décodage par qr-scanner (BarcodeDetector natif quand il existe, sinon un décodeur dans un Web Worker).
  // PWA : manifeste dédié (static/playground/qr-scanner.webmanifest, choisi par +layout.svelte)
  // et service worker limité à cette page (static/playground/qr-scanner-sw.js).
  import { onMount } from 'svelte';
  import { dev } from '$app/environment';
  import { analyze } from '#lib/qrContent.js';

  const STORAGE_KEY = 'playground-qr-scanner';
  const MAX_HISTORY = 50;
  const SW_URL = '/playground/qr-scanner-sw.js';
  const SW_SCOPE = '/playground/qr-scanner';

  /** @type {HTMLVideoElement} */
  let video = $state();
  /** @type {HTMLInputElement} */
  let fileInput = $state();
  let QrScanner = null; // chargé à la demande (la page est prérendue côté serveur)
  let scanner = null;

  let status = $state('idle'); // idle | starting | scanning | paused | error
  let error = $state('');
  let hasCamera = $state(true);
  let cameras = $state([]);
  let cameraId = $state('environment');
  let hasFlash = $state(false);
  let flashOn = $state(false);

  let result = $state(null); // { data, at, source }
  let info = $derived(result ? analyze(result.data) : null);
  let history = $state([]);
  let copied = $state('');
  let dragging = $state(false);
  let imageError = $state('');

  let installPrompt = $state(null);
  let offlineReady = $state(false);
  let isIOS = $state(false);
  let standalone = $state(false);
  let loaded = false;

  onMount(() => {
    try {
      history = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}').history ?? [];
    } catch { /* stockage illisible ou indisponible : historique vide */ }
    loaded = true;

    isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    standalone = matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

    registerServiceWorker();

    const onInstallPrompt = (e) => {
      e.preventDefault();
      installPrompt = e;
    };
    const onInstalled = () => (installPrompt = null);
    const onVisibility = () => {
      // la caméra s'arrête quand l'onglet est caché (batterie, voyant caméra) et reprend au retour
      if (!scanner) return;
      if (document.hidden && status === 'scanning') scanner.stop();
      else if (!document.hidden && status === 'scanning') scanner.start().catch(showCameraError);
    };
    window.addEventListener('beforeinstallprompt', onInstallPrompt);
    window.addEventListener('appinstalled', onInstalled);
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('paste', onPaste);

    loadLibrary().then(async () => {
      hasCamera = await QrScanner.hasCamera();
    });

    return () => {
      window.removeEventListener('beforeinstallprompt', onInstallPrompt);
      window.removeEventListener('appinstalled', onInstalled);
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('paste', onPaste);
      scanner?.destroy();
      scanner = null;
    };
  });

  $effect(() => {
    const data = { history };
    if (loaded) {
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
      } catch { /* navigation privée, quota... */ }
    }
  });

  async function loadLibrary() {
    QrScanner ??= (await import('qr-scanner')).default;
    return QrScanner;
  }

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
      // Le décodeur (Web Worker) n'est chargé qu'au premier scan : on le charge maintenant, à travers
      // le service worker, pour qu'il soit en cache avant de passer hors ligne.
      // (Rien à charger quand le navigateur a un BarcodeDetector natif.)
      await loadLibrary();
      const engine = await QrScanner.createQrEngine();
      if (engine instanceof Worker) engine.terminate();
      // les fichiers déjà chargés avant que le service worker ne contrôle la page
      const urls = [location.pathname, ...performance.getEntriesByType('resource').map((r) => r.name)]
        .filter((url) => new URL(url, location.href).origin === location.origin);
      await new Promise((resolve) => {
        const channel = new MessageChannel();
        channel.port1.onmessage = resolve; // le service worker répond une fois les fichiers en cache
        registration.active.postMessage({ type: 'CACHE_URLS', urls }, [channel.port2]);
      });
      offlineReady = true;
    } catch (e) {
      console.warn('Service worker non enregistré', e);
    }
  }

  async function start() {
    error = '';
    imageError = '';
    if (!window.isSecureContext) {
      status = 'error';
      error = 'La caméra n\'est accessible qu\'en HTTPS (ou sur localhost).';
      return;
    }
    status = 'starting';
    try {
      await loadLibrary();
      if (!scanner) {
        scanner = new QrScanner(video, onDecode, {
          returnDetailedScanResult: true,
          preferredCamera: cameraId,
          highlightScanRegion: true,
          highlightCodeOutline: true,
          maxScansPerSecond: 15,
          onDecodeError: () => {}, // « aucun QR code dans l'image » : rien à signaler, on continue
        });
      }
      await scanner.start();
      status = 'scanning';
      // les noms des caméras ne sont connus qu'une fois l'accès accordé
      cameras = await QrScanner.listCameras(true);
      hasFlash = await scanner.hasFlash();
      flashOn = scanner.isFlashOn();
    } catch (e) {
      showCameraError(e);
    }
  }

  function showCameraError(e) {
    status = 'error';
    const name = e?.name ?? '';
    const message = String(e?.message ?? e);
    if (name === 'NotAllowedError' || /denied|permission/i.test(message)) {
      error = 'Accès à la caméra refusé. Autorise-le dans les réglages du navigateur, ou importe une image.';
    } else if (name === 'NotFoundError' || /camera not found/i.test(message)) {
      error = 'Aucune caméra trouvée. Tu peux importer une image ou coller une capture d\'écran.';
      hasCamera = false;
    } else if (name === 'NotReadableError') {
      error = 'La caméra est déjà utilisée par une autre application.';
    } else {
      error = `Impossible de démarrer la caméra (${message}).`;
    }
  }

  function stop() {
    scanner?.stop();
    status = 'idle';
    flashOn = false;
  }

  async function switchCamera(id) {
    cameraId = id;
    if (!scanner) return;
    try {
      await scanner.setCamera(id);
      hasFlash = await scanner.hasFlash();
      flashOn = scanner.isFlashOn();
    } catch (e) {
      showCameraError(e);
    }
  }

  async function toggleFlash() {
    if (!scanner) return;
    try {
      await scanner.toggleFlash();
      flashOn = scanner.isFlashOn();
    } catch { /* lampe indisponible sur cette caméra */ }
  }

  function onDecode(scanResult) {
    const data = scanResult?.data ?? scanResult;
    if (!data) return;
    // une détection suffit : on met la caméra en pause pour lire le résultat tranquillement
    scanner?.pause();
    status = 'paused';
    showResult(data, 'caméra');
    navigator.vibrate?.(80);
  }

  function showResult(data, source) {
    result = { data, at: new Date().toISOString(), source };
    copied = '';
    history = [result, ...history.filter((h) => h.data !== data)].slice(0, MAX_HISTORY);
  }

  async function resume() {
    result = null;
    if (scanner && status === 'paused') {
      try {
        await scanner.start();
        status = 'scanning';
      } catch (e) {
        showCameraError(e);
      }
    }
  }

  async function scanImage(file) {
    imageError = '';
    if (!file || !file.type.startsWith('image/')) {
      imageError = 'Ce fichier n\'est pas une image.';
      return;
    }
    try {
      await loadLibrary();
      const found = await QrScanner.scanImage(file, { returnDetailedScanResult: true, alsoTryWithoutScanRegion: true });
      if (status === 'scanning') {
        scanner?.pause();
        status = 'paused';
      }
      showResult(found.data, 'image');
    } catch {
      imageError = 'Aucun QR code trouvé dans cette image.';
    }
  }

  function onFileChange(e) {
    scanImage(e.currentTarget.files?.[0]);
    e.currentTarget.value = ''; // permet de réimporter la même image
  }

  function onPaste(e) {
    const item = [...(e.clipboardData?.items ?? [])].find((i) => i.type.startsWith('image/'));
    if (item) {
      e.preventDefault();
      scanImage(item.getAsFile());
    }
  }

  function onDrop(e) {
    e.preventDefault();
    dragging = false;
    scanImage(e.dataTransfer?.files?.[0]);
  }

  async function copy(text, what = 'content') {
    try {
      await navigator.clipboard.writeText(text);
      copied = what;
      setTimeout(() => copied === what && (copied = ''), 2000);
    } catch {
      copied = '';
    }
  }

  async function share(text) {
    try {
      await navigator.share(info?.type === 'url' ? { url: text } : { text });
    } catch { /* partage annulé */ }
  }

  function downloadContact(text) {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/vcard' }));
    const a = Object.assign(document.createElement('a'), { href: url, download: 'contact.vcf' });
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  async function install() {
    if (!installPrompt) return;
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
  }

  function removeFromHistory(item) {
    history = history.filter((h) => h !== item);
  }

  function clearHistory() {
    if (confirm('Effacer tout l\'historique des scans ?')) history = [];
  }

  const formatDate = (iso) =>
    new Date(iso).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' });

  const canShare = () => typeof navigator !== 'undefined' && 'share' in navigator;
</script>

<svelte:head>
  <title>Lecteur de QR code</title>
  <meta name="description" content="Lecteur de QR code dans le navigateur : caméra, image ou capture collée. Rien ne quitte l'appareil, fonctionne hors ligne.">
  <meta name="theme-color" content="#7c5cbf">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <meta name="apple-mobile-web-app-title" content="QR Scanner">
  <meta name="apple-mobile-web-app-status-bar-style" content="default">
  <link rel="apple-touch-icon" href="/playground/qr-scanner-180.png">
</svelte:head>

<div class="qr">
  <header>
    <h1>Lecteur de QR code</h1>
    <p class="tagline">
      Caméra, image ou capture collée (<kbd>Ctrl</kbd>/<kbd>⌘</kbd>+<kbd>V</kbd>).
      Tout se passe dans ton navigateur : rien n'est envoyé nulle part.
    </p>
  </header>

  <section class="viewer" class:active={status === 'scanning' || status === 'paused' || status === 'starting'}>
    <!-- svelte-ignore a11y_media_has_caption -->
    <video bind:this={video} playsinline muted></video>
    {#if status === 'idle' || status === 'error'}
      <div class="placeholder">
        {#if hasCamera}
          <button class="primary big" onclick={start}>📷 Scanner avec la caméra</button>
        {:else}
          <p>Pas de caméra détectée sur cet appareil.</p>
        {/if}
        {#if error}<p class="error" role="alert">{error}</p>{/if}
      </div>
    {:else if status === 'starting'}
      <div class="placeholder"><p>Ouverture de la caméra…</p></div>
    {/if}
  </section>

  {#if status === 'scanning' || status === 'paused'}
    <div class="controls">
      {#if cameras.length > 1}
        <label>
          Caméra
          <select value={cameraId} onchange={(e) => switchCamera(e.currentTarget.value)}>
            <option value="environment">Arrière (par défaut)</option>
            <option value="user">Avant</option>
            {#each cameras as camera (camera.id)}
              <option value={camera.id}>{camera.label}</option>
            {/each}
          </select>
        </label>
      {/if}
      {#if hasFlash}
        <button onclick={toggleFlash} aria-pressed={flashOn}>{flashOn ? '🔦 Éteindre' : '🔦 Lampe'}</button>
      {/if}
      <button onclick={stop}>⏹ Arrêter</button>
    </div>
  {/if}

  {#if result && info}
    <section class="result" aria-live="polite" data-type={info.type}>
      <div class="result-head">
        <span class="badge">{info.label}</span>
        <span class="meta">via {result.source} · {formatDate(result.at)}</span>
      </div>

      {#if info.type === 'url'}
        <p class="host">{info.host}</p>
        <p class="data url">{info.href}</p>
        {#if info.insecure}
          <p class="warning">⚠️ Lien non chiffré (http) : vérifie l'adresse avant de l'ouvrir.</p>
        {/if}
      {:else if info.type === 'wifi'}
        <dl class="wifi">
          <dt>Réseau</dt><dd>{info.wifi.ssid}{info.wifi.hidden ? ' (masqué)' : ''}</dd>
          <dt>Sécurité</dt><dd>{info.wifi.security}</dd>
          {#if info.wifi.password}
            <dt>Mot de passe</dt>
            <dd>
              <code>{info.wifi.password}</code>
              <button class="small" onclick={() => copy(info.wifi.password, 'password')}>
                {copied === 'password' ? '✓ Copié' : 'Copier'}
              </button>
            </dd>
          {/if}
        </dl>
      {:else if info.type === 'contact'}
        <p class="host">{info.name}</p>
        <details><summary>Contenu brut</summary><pre class="data">{result.data}</pre></details>
      {:else}
        <pre class="data">{result.data}</pre>
      {/if}

      <div class="actions">
        {#if info.href}
          <a class="button primary" href={info.href} target="_blank" rel="noopener noreferrer">
            {info.type === 'url' ? 'Ouvrir le lien' : info.type === 'geo' ? 'Voir sur la carte' : 'Ouvrir'}
          </a>
        {/if}
        {#if info.type === 'contact'}
          <button class="primary" onclick={() => downloadContact(result.data)}>Ajouter aux contacts</button>
        {/if}
        <button onclick={() => copy(result.data)}>{copied === 'content' ? '✓ Copié' : 'Copier'}</button>
        {#if canShare()}
          <button onclick={() => share(result.data)}>Partager</button>
        {/if}
        {#if status === 'paused'}
          <button onclick={resume}>🔄 Scanner à nouveau</button>
        {:else}
          <button onclick={() => (result = null)}>Fermer</button>
        {/if}
      </div>
    </section>
  {/if}

  <section
    class="dropzone"
    class:dragging
    aria-label="Importer une image"
    ondragover={(e) => { e.preventDefault(); dragging = true; }}
    ondragleave={() => (dragging = false)}
    ondrop={onDrop}
  >
    <p>Ou glisse une image ici, colle une capture d'écran, ou</p>
    <button onclick={() => fileInput.click()}>🖼️ Choisir une image</button>
    <input bind:this={fileInput} type="file" accept="image/*" onchange={onFileChange} hidden>
    {#if imageError}<p class="error" role="alert">{imageError}</p>{/if}
  </section>

  {#if history.length}
    <section class="history">
      <div class="history-head">
        <h2>Historique</h2>
        <button class="small" onclick={clearHistory}>Tout effacer</button>
      </div>
      <ul>
        {#each history as item (item.at + item.data)}
          {@const kind = analyze(item.data)}
          <li>
            <button class="entry" onclick={() => (result = item)} title="Afficher">
              <span class="badge">{kind.label}</span>
              <span class="text">{kind.type === 'wifi' ? kind.wifi.ssid : kind.type === 'contact' ? kind.name : item.data}</span>
              <span class="meta">{formatDate(item.at)}</span>
            </button>
            <button class="small remove" onclick={() => removeFromHistory(item)} aria-label="Supprimer de l'historique">✕</button>
          </li>
        {/each}
      </ul>
      <p class="meta">L'historique reste dans ce navigateur (localStorage).</p>
    </section>
  {/if}

  <footer class="pwa">
    {#if installPrompt}
      <button class="primary" onclick={install}>⬇️ Installer l'application</button>
    {:else if isIOS && !standalone}
      <p>Pour l'installer : bouton <strong>Partager</strong> puis <strong>Sur l'écran d'accueil</strong>.</p>
    {/if}
    {#if offlineReady}
      <p class="meta">✓ Disponible hors ligne</p>
    {/if}
  </footer>
</div>

<style>
  .qr {
    --violet: #7c5cbf;
    --violet-light: #ece5f8;
    --orange: #f2a65a;
    --orange-light: #fdf0e3;
    --ink: #2f2a3a;
    font-family: system-ui, -apple-system, sans-serif;
    color: var(--ink);
  }
  h1 {
    color: var(--violet);
    margin-bottom: 0.3em;
  }
  h2 {
    font-size: 1.1em;
    margin: 0;
  }
  .tagline {
    margin-top: 0;
    color: #5d5670;
  }
  kbd {
    font-size: 0.85em;
    padding: 0 0.3em;
    border: 1px solid #cfc7dd;
    border-radius: 4px;
    background: #faf8fd;
  }
  button,
  .button {
    font: inherit;
    cursor: pointer;
    border: 1px solid #cfc7dd;
    background: white;
    color: var(--ink);
    border-radius: 999px;
    padding: 0.5em 1em;
    text-decoration: none;
    display: inline-block;
    line-height: 1.2;
  }
  button:hover,
  .button:hover {
    border-color: var(--violet);
  }
  .primary {
    background: var(--violet);
    border-color: var(--violet);
    color: white;
  }
  .primary:hover {
    background: #6a4cab;
  }
  .big {
    font-size: 1.1em;
    padding: 0.8em 1.4em;
  }
  .small {
    font-size: 0.85em;
    padding: 0.25em 0.7em;
  }
  .viewer {
    position: relative;
    border-radius: 16px;
    overflow: hidden;
    background: linear-gradient(135deg, var(--violet-light), var(--orange-light));
    min-height: 220px;
    display: grid;
    place-items: center;
  }
  .viewer.active {
    background: #111;
    aspect-ratio: 4 / 3;
  }
  video {
    width: 100%;
    height: 100%;
    object-fit: cover;
    display: none;
  }
  .viewer.active video {
    display: block;
  }
  .placeholder {
    text-align: center;
    padding: 1.5em;
  }
  .viewer.active .placeholder {
    position: absolute;
    color: white;
  }
  .controls,
  .actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5em;
    align-items: center;
    margin: 0.8em 0;
  }
  .controls label {
    display: flex;
    gap: 0.4em;
    align-items: center;
  }
  select {
    font: inherit;
    padding: 0.35em;
    border-radius: 8px;
    max-width: 14em;
  }
  .result {
    margin: 1em 0;
    padding: 1em 1.2em;
    border-radius: 16px;
    background: var(--violet-light);
    border-left: 6px solid var(--violet);
  }
  .result[data-type='wifi'],
  .result[data-type='contact'] {
    background: var(--orange-light);
    border-left-color: var(--orange);
  }
  .result-head {
    display: flex;
    flex-wrap: wrap;
    gap: 0.6em;
    align-items: baseline;
  }
  .badge {
    background: var(--violet);
    color: white;
    border-radius: 999px;
    padding: 0.1em 0.7em;
    font-size: 0.8em;
    font-weight: 600;
    white-space: nowrap;
  }
  .result[data-type='wifi'] .badge,
  .result[data-type='contact'] .badge {
    background: #c97a2c;
  }
  .meta {
    font-size: 0.8em;
    color: #756e86;
  }
  .host {
    font-size: 1.3em;
    font-weight: 700;
    margin: 0.5em 0 0.1em;
    word-break: break-all;
  }
  .data {
    font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
    font-size: 0.9em;
    white-space: pre-wrap;
    word-break: break-all;
    margin: 0.5em 0;
    max-height: 14em;
    overflow: auto;
    background: none;
    color: inherit;
    padding: 0;
  }
  .warning {
    color: #9a4b00;
    font-size: 0.9em;
  }
  .wifi {
    display: grid;
    grid-template-columns: auto 1fr;
    gap: 0.3em 1em;
    margin: 0.8em 0;
  }
  .wifi dt {
    font-weight: 600;
  }
  .wifi dd {
    margin: 0;
    display: flex;
    gap: 0.5em;
    align-items: center;
    flex-wrap: wrap;
    word-break: break-all;
  }
  .error {
    color: #b3261e;
  }
  .viewer.active .error {
    color: #ffb4ab;
  }
  .dropzone {
    margin: 1em 0;
    padding: 1em;
    border: 2px dashed #d7cfe6;
    border-radius: 16px;
    text-align: center;
    transition: background 0.2s, border-color 0.2s;
  }
  .dropzone p {
    margin: 0 0 0.6em;
  }
  .dropzone.dragging {
    background: var(--orange-light);
    border-color: var(--orange);
  }
  .history {
    margin: 1.5em 0;
  }
  .history-head {
    display: flex;
    justify-content: space-between;
    align-items: center;
  }
  .history ul {
    list-style: none;
    padding: 0;
    margin: 0.6em 0;
  }
  .history li {
    display: flex;
    gap: 0.4em;
    align-items: center;
    margin-bottom: 0.4em;
  }
  .entry {
    flex: 1;
    min-width: 0;
    display: flex;
    gap: 0.6em;
    align-items: center;
    text-align: left;
    border-radius: 12px;
  }
  .entry .text {
    flex: 1;
    min-width: 0;
    overflow: hidden;
    text-overflow: ellipsis;
    white-space: nowrap;
  }
  .remove {
    border-radius: 50%;
  }
  .pwa {
    margin-top: 1.5em;
    text-align: center;
  }
</style>
