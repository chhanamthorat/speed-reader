/* A complete version is cached before it can replace the current reader. */
importScripts('./offline-assets.js');
const cachePrefix = `still-${self.registration.scope}-`;
const cacheName = cachePrefix + self.STILL_OFFLINE.version;
const assetUrls = self.STILL_OFFLINE.files.map(file => new URL(file, self.registration.scope).href);
const knownAssets = new Set(assetUrls);
const indexUrl = new URL('index.html', self.registration.scope).href;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    try {
      // Bound concurrent requests, including all PDF fonts and CMaps for offline imports.
      for (let i = 0; i < assetUrls.length; i += 10) {
        await cache.addAll(assetUrls.slice(i, i + 10).map(url => new Request(url, {cache:'reload'})));
      }
    } catch (error) { await caches.delete(cacheName); throw error; }
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith(cachePrefix) && name !== cacheName) await caches.delete(name);
    await self.clients.claim();
  })());
});
self.addEventListener('message', event => {
  if (event.data?.type === 'ACTIVATE_UPDATE') event.waitUntil(self.skipWaiting());
});
self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (!url.href.startsWith(self.registration.scope)) return;
  const isAppPage = request.mode === 'navigate' && (url.pathname === new URL(self.registration.scope).pathname || url.pathname === new URL(indexUrl).pathname);
  if (!isAppPage && !knownAssets.has(url.href)) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(isAppPage ? indexUrl : request);
    return cached || fetch(request);
  })());
});
