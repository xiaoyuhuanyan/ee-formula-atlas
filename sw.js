/* ============================================================
   EE & AI Formula Atlas — Offline PWA Service Worker (v2)
   ============================================================ */

const CACHE_NAME = 'ee-atlas-mobile-v2';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.json?v=2',
  './icon.svg?v=2',
  './icon-192.png?v=2',
  './icon-512.png?v=2',
  './icon-192.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);

  // Cache-First for KaTeX CDN assets (CSS, JS, WOFF2 fonts) so math stays offline
  if (url.origin === 'https://cdn.jsdelivr.net') {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          }
          return resp;
        }).catch(() => cached);
      })
    );
    return;
  }

  // Same-origin: Stale-While-Revalidate with offline index.html fallback
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        const netPromise = fetch(event.request).then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(event.request, copy));
          }
          return resp;
        }).catch(() => null);

        if (cached) return cached;
        return netPromise.then((resp) => resp || caches.match('./index.html'));
      })
    );
  }
});
