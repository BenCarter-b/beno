/* BENO's offline copy of itself.
   Every file the app needs is saved on the iPad the first time it opens, so
   from then on it runs with no internet at all. A new version (when there is
   one and the iPad is online) downloads quietly in the background and takes
   over the next time BENO is opened fresh — never in the middle of writing.

   /__lib/… serves files out of the writer's library (cover pictures). */

const VERSION = '__BENO_VERSION__';
const FILES = __BENO_FILES__;
const CACHE = 'beno-' + VERSION;

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // a few at a time: a 16 MB first install shouldn't trip over itself
    const queue = FILES.slice();
    const worker = async () => {
      while (queue.length) {
        const f = queue.shift();
        const res = await fetch(new Request(f, { cache: 'reload' }));
        if (!res.ok) throw new Error(f + ': ' + res.status);
        await cache.put(f, res);
      }
    };
    await Promise.all([worker(), worker(), worker(), worker(), worker(), worker()]);
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith('beno-') && k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  if (event.data === 'version') event.source && event.source.postMessage({ version: VERSION });
});

/* ---------------- the library, read straight from IndexedDB -------------- */
function openDb() {
  return new Promise((resolve, reject) => {
    const r = indexedDB.open('beno', 1);
    r.onupgradeneeded = () => { if (!r.result.objectStoreNames.contains('files')) r.result.createObjectStore('files', { keyPath: 'path' }); };
    r.onsuccess = () => resolve(r.result);
    r.onerror = () => reject(r.error);
  });
}
async function libFile(path) {
  const db = await openDb();
  try {
    return await new Promise((resolve, reject) => {
      const g = db.transaction('files').objectStore('files').get(path);
      g.onsuccess = () => resolve(g.result);
      g.onerror = () => reject(g.error);
    });
  } finally { db.close(); }
}
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', gif: 'image/gif', svg: 'image/svg+xml', html: 'text/html', json: 'application/json' };

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  const scope = new URL(self.registration.scope);
  const rel = url.pathname.startsWith(scope.pathname) ? url.pathname.slice(scope.pathname.length) : null;
  if (rel === null) return;

  if (rel.startsWith('__lib/')) {
    event.respondWith((async () => {
      const path = rel.slice(6).split('/').map((s) => { try { return decodeURIComponent(s); } catch { return s; } }).join('/');
      const rec = await libFile(path).catch(() => null);
      if (!rec || rec.type !== 'file') return new Response('', { status: 404 });
      let body = rec.data;
      if (rec.b64) {
        const bin = atob(rec.data);
        body = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) body[i] = bin.charCodeAt(i);
      }
      const ext = path.split('.').pop().toLowerCase();
      return new Response(body, { headers: { 'Content-Type': MIME[ext] || 'application/octet-stream', 'Cache-Control': 'no-store' } });
    })());
    return;
  }

  // the app itself: the saved copy first, always (offline is the normal case)
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const key = rel === '' || event.request.mode === 'navigate' ? 'index.html' : rel;
    const hit = await cache.match(key, { ignoreSearch: true });
    if (hit) return hit;
    try {
      const res = await fetch(event.request);
      if (res.ok) cache.put(key, res.clone());
      return res;
    } catch {
      return (await cache.match('index.html')) || new Response('BENO is offline and this file was never saved.', { status: 503 });
    }
  })());
});
