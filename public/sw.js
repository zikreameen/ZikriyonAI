/* ==========================================================================
   Zikriyon AI — Service Worker  (v4)
   HTML: network-first · static same-origin assets: stale-while-revalidate
   /api/* and /admin never cached. Works for browser PWA, Android TWA and Windows app.
   ========================================================================== */
const CACHE_NAME = 'zikriyon-v4';
const PRECACHE_URLS = [
  '/', '/index.html', '/manifest.json', '/zikriyon.png', '/ZikriyonAI.img', '/404.html', '/firebase-messaging-sw.js',
  '/zikriyon-config.js', '/zikriyon-catalog.js', '/zikriyon-engine.js', '/zikriyon-billing.js', '/zikriyon-store.js',
  '/zikriyon-features.js', '/zikriyon-panels.js', '/zikriyon-app.js', '/zikriyon-features.css'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
    .then((cache) => Promise.all(PRECACHE_URLS.map((u) =>
      cache.add(new Request(u, { cache: 'reload' })).catch((e) => console.warn('[SW] precache skipped:', u, e && e.message)))))
    // no skipWaiting here: the page shows "Update ready" and asks us (SKIP_WAITING) so a chat is never reloaded mid-answer
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
    .then((names) => Promise.all(names.filter((n) => n !== CACHE_NAME).map((n) => caches.delete(n))))
    .then(() => self.clients.claim())
  );
});

const putSafe = (req, res) => {
  if (!res || res.status !== 200 || res.type !== 'basic') return;
  const copy = res.clone();
  caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return; // fonts, firebase, ZIKOS API: browser handles
  if (url.pathname.startsWith('/api/') || url.pathname === '/admin') return;
  if (url.pathname === '/sw.js' || request.headers.has('range')) return;
  
  const isPage = request.mode === 'navigate' || (request.headers.get('accept') || '').includes('text/html');
  if (isPage) {
    event.respondWith(
      fetch(request)
      .then((res) => { putSafe(request, res); return res; })
      .catch(() => caches.match(request).then((c) => c || caches.match('/index.html')))
    );
    return;
  }
  
  // stale-while-revalidate: instant from cache, always refreshed in the background
  event.respondWith(
    caches.match(request).then((cached) => {
      const net = fetch(request).then((res) => { putSafe(request, res); return res; }).catch(() => null);
      if (cached) { event.waitUntil(net); return cached; }
      return net.then((res) => {
        if (res) return res;
        if (request.destination === 'image') return caches.match('/zikriyon.png');
        if (request.destination === 'script') return new Response("console.warn('[SW] offline: script not cached', " + JSON.stringify(request.url) + ');', { headers: { 'Content-Type': 'application/javascript' } });
        if (request.destination === 'style') return new Response('/* offline */', { headers: { 'Content-Type': 'text/css' } });
        return Response.error();
      });
    })
  );
});

self.addEventListener('message', (event) => {
  const d = event.data || {};
  if (d.type === 'SKIP_WAITING') self.skipWaiting();
  if (d.type === 'CLEAR_CACHE') caches.keys().then((n) => Promise.all(n.map((k) => caches.delete(k))));
  if (d.type === 'GET_VERSION' && event.source) event.source.postMessage({ type: 'VERSION', cache: CACHE_NAME });
});

self.addEventListener('sync', (event) => { if (event.tag === 'sync-chats') event.waitUntil(Promise.resolve()); });