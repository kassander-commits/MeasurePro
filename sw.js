const APP_CACHE = 'measurepro-app-v1';
const DWG_CACHE = 'measurepro-dwg-v1';
const APP_ASSETS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(APP_CACHE)
      .then((cache) => cache.addAll(APP_ASSETS))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys
        .filter((k) => k !== APP_CACHE && k !== DWG_CACHE)
        .map((k) => caches.delete(k))
    )).then(() => self.clients.claim())
  );
});

function isDwgEngineRequest(url) {
  return (
    url.includes('libredwg-web') ||
    url.includes('cdn.jsdelivr.net/npm/@mlightcad') ||
    url.includes('unpkg.com/@mlightcad')
  );
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  if (isDwgEngineRequest(req.url)) {
    event.respondWith(
      caches.open(DWG_CACHE).then(async (cache) => {
        const cached = await cache.match(req, { ignoreSearch: false });
        if (cached) return cached;
        const fresh = await fetch(req);
        if (fresh && (fresh.ok || fresh.type === 'opaque')) {
          cache.put(req, fresh.clone());
        }
        return fresh;
      })
    );
    return;
  }

  const url = new URL(req.url);
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.open(APP_CACHE).then(async (cache) => {
        const cached = await cache.match(req);
        if (cached) return cached;
        try {
          const fresh = await fetch(req);
          if (fresh && fresh.ok) cache.put(req, fresh.clone());
          return fresh;
        } catch (_) {
          if (req.mode === 'navigate') {
            return cache.match('./index.html');
          }
          throw _;
        }
      })
    );
  }
});
