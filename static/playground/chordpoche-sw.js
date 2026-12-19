// Service worker de ChordPoche (src/routes/playground/chordpoche), calqué sur celui du lecteur de QR code.
// Enregistré avec le scope /playground/chordpoche : il ne contrôle que cette page, pas le reste du blog.
// Fichier plat (pas de dossier static/playground/chordpoche/) : un dossier du même nom que la page
// masquerait build/playground/chordpoche.html sur un serveur statique.
//
// Stratégies :
// - la page (navigation) : réseau d'abord, cache si hors ligne ;
// - /_app/immutable/* (fichiers hachés par Vite) : cache d'abord, ils ne changent jamais ;
// - le reste du même domaine (manifeste, icônes, global.css...) : cache puis mise à jour en arrière-plan.
// Changer VERSION purge les anciens caches.

const VERSION = 'chordpoche-v1';
const PAGE = '/playground/chordpoche';
const PRECACHE = [
  PAGE,
  '/playground/chordpoche.webmanifest',
  '/playground/chordpoche-192.png',
  '/playground/chordpoche-512.png',
  '/playground/chordpoche-maskable-512.png',
  '/playground/chordpoche-180.png',
  '/global.css',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(VERSION);
      await cache.addAll(PRECACHE);
      // les scripts et styles de la page prérendue (chemins relatifs du type ../_app/immutable/...)
      const html = await (await cache.match(PAGE)).text();
      const assets = [...html.matchAll(/["'(]([^"'()\s]*_app\/immutable\/[^"'()\s]+)["')]/g)]
        .map((m) => new URL(m[1], new URL(PAGE, self.location.origin)).pathname);
      await cache.addAll([...new Set(assets)]);
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith('chordpoche-') && k !== VERSION).map((k) => caches.delete(k)));
      await self.clients.claim();
    })(),
  );
});

// la page envoie la liste des fichiers qu'elle a chargés avant d'être contrôlée (dont le worklet de capture audio)
self.addEventListener('message', (event) => {
  if (event.data?.type !== 'CACHE_URLS' || !Array.isArray(event.data.urls)) return;
  const urls = event.data.urls
    .map((u) => new URL(u, self.location.origin))
    .filter((u) => u.origin === self.location.origin)
    .map((u) => u.pathname + u.search);
  event.waitUntil(
    caches
      .open(VERSION)
      .then((cache) =>
        Promise.all(
          urls.map(async (url) => {
            if (!(await cache.match(url))) await cache.add(url).catch(() => {});
          }),
        ),
      )
      .then(() => event.ports[0]?.postMessage('cached')),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // polices, CDN, statistiques : le navigateur s'en charge

  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith('/_app/immutable/')) {
    event.respondWith(cacheFirst(request));
  } else {
    event.respondWith(staleWhileRevalidate(request, event));
  }
});

async function networkFirst(request) {
  const cache = await caches.open(VERSION);
  try {
    const response = await fetch(request);
    if (response.ok) await cache.put(PAGE, response.clone());
    return response;
  } catch {
    return (await cache.match(PAGE)) ?? Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  if (cached) return cached;
  const response = await fetch(request);
  if (response.ok) await cache.put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request, event) {
  const cache = await caches.open(VERSION);
  const cached = await cache.match(request);
  const update = fetch(request)
    .then(async (response) => {
      if (response.ok) await cache.put(request, response.clone());
      return response;
    })
    .catch(() => cached ?? Response.error());
  if (cached) {
    event.waitUntil(update);
    return cached;
  }
  return update;
}
