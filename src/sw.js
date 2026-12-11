/* SmashTrack's offline copy.

   On the first visit every file the app needs is saved, and from then on it
   opens from that copy at once, with or without signal. The build fills in the
   list of files and a version made from their contents, so any change at all
   makes a new version. A new version downloads quietly and waits until the
   person says to switch, so nothing changes in the middle of a session. */
const VERSION = '__VERSION__';
const FILES = __FILES__;
const CACHE = 'smashtrack-v1-' + VERSION;

self.addEventListener('install', (e) => {
  e.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      // "reload" skips the browser's own cache, which may hold an older copy.
      await cache.addAll(FILES.map((f) => new Request(f, { cache: 'reload' })));
      // SmashTrack 0.9 always fetched the page fresh, so anyone coming from it
      // is already looking at this version and there is nothing to ask.
      const old = await caches.keys();
      if (old.some((k) => /^smashtrack-20/.test(k))) await self.skipWaiting();
    })()
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys()) if (k.startsWith('smashtrack-') && k !== CACHE) await caches.delete(k);
      await self.clients.claim();
    })()
  );
});

self.addEventListener('message', (e) => {
  if (e.data === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
  const { request } = e;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const path = url.pathname.slice(new URL(self.registration.scope).pathname.length);
      const isApp = request.mode === 'navigate' && (path === '' || path === 'index.html');
      const hit = await cache.match(isApp ? './index.html' : url.pathname);
      return hit || fetch(request);
    })()
  );
});
