// Service worker de cacheo de assets — no cachea HTML, Server Actions ni
// Route Handlers de datos (polling de pedido, login, etc.), para no arriesgar
// servir data de tenant stale. Ver docs/decisiones.md, fase 6.
const CACHE_NAME = 'omega-assets-v1';

const CACHEABLE_PATH_PREFIXES = [
  '/_next/static/',
  '/_next/image',
  '/icons/',
  '/storage/v1/object/public/',
];

function isCacheable(url) {
  // Los assets de Storage vienen de un host distinto (Supabase local/cloud);
  // todo lo demás cross-origin se ignora.
  if (url.origin !== self.location.origin) {
    return url.pathname.includes('/storage/v1/object/public/');
  }
  return CACHEABLE_PATH_PREFIXES.some((prefix) => url.pathname.includes(prefix));
}

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const names = await caches.keys();
      await Promise.all(names.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name)));
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);
  if (!isCacheable(url)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE_NAME);
      const cached = await cache.match(event.request);
      if (cached) return cached;

      const response = await fetch(event.request);
      if (response.ok) cache.put(event.request, response.clone());
      return response;
    })(),
  );
});
