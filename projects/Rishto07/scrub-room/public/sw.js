/* ScrubRoom Service Worker — App Shell Only
 * NEVER caches imported user documents, transcripts, or exported ZIPs.
 */
const CACHE_NAME = 'scrubroom-shell-v6';
const APP_SHELL_URLS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon.svg',
  './aossie-logo.svg',
  './icon-192.png',
  './icon-512.png',
  './apple-touch-icon.png',
  /* __SCRUBROOM_BUILD_ASSETS__ */
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL_URLS)).then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Only cache same-origin static app shell assets; never cross-origin or blob/data.
  if (url.origin !== self.location.origin) return;
  if (url.protocol !== 'http:' && url.protocol !== 'https:') return;

  event.respondWith(
    caches.open(CACHE_NAME).then(async (cache) => {
      const cached = await cache.match(url.href);
      if (cached) return cached;

      try {
        const res = await fetch(req);
        if (res.ok && (res.type === 'basic' || res.type === 'cors')) {
          await cache.put(url.href, res.clone());
        }
        return res;
      } catch {
        if (req.mode === 'navigate') {
          const fallback = await cache.match('./index.html');
          if (fallback) return fallback;
        }
        return Response.error();
      }
    }),
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});
