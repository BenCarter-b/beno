/* BENO's offline copy of itself.
   Every file the app needs is saved on the iPad the first time it opens, so
   from then on it runs with no internet at all. A new version (when there is
   one and the iPad is online) downloads quietly in the background and takes
   over the next time BENO is opened fresh — never in the middle of writing.

   /__lib/… serves files out of the writer's library (cover pictures). */

const VERSION = '2026-12-30-d1980f76ac';
const FILES = ["./","LICENSE-NEO.txt","app/cards.js","app/core.js","app/editor.js","app/export.js","app/find.js","app/footnotes.js","app/litrpg.js","app/menu.js","app/nav.js","app/options.js","app/paragraphs.js","app/print.js","app/saving.js","app/screenplay.js","app/shelf.js","app/spellcheck.js","app/startup.js","app/tabs.js","app/typing-rules.js","app/typing.js","app/undo.js","app/vim.js","beno-breaks.js","beno-darlings.js","beno-early.js","beno-editing.js","beno-headings.js","beno-health.js","beno-pages.js","beno-paragraphs.js","beno-preview.js","beno-shim.js","beno-spell.js","beno-ui.js","beno.css","covers.js","dict/en-AU/index.aff","dict/en-AU/index.dic","dict/en-CA/index.aff","dict/en-CA/index.dic","dict/en-GB/index.aff","dict/en-GB/index.dic","dict/en-US/index.aff","dict/en-US/index.dic","dict/languages.json","fonts/LICENSE-abril-fatface.txt","fonts/LICENSE-alegreya.txt","fonts/LICENSE-anton.txt","fonts/LICENSE-bebas-neue.txt","fonts/LICENSE-cinzel.txt","fonts/LICENSE-courier-prime.txt","fonts/LICENSE-forum.txt","fonts/LICENSE-gelasio.txt","fonts/LICENSE-ia-writer-quattro.txt","fonts/LICENSE-ibm-plex-mono.txt","fonts/LICENSE-josefin-sans.txt","fonts/LICENSE-jost.txt","fonts/LICENSE-libre-baskerville.txt","fonts/LICENSE-libre-bodoni.txt","fonts/LICENSE-lora.txt","fonts/LICENSE-marck-script.txt","fonts/LICENSE-merriweather.txt","fonts/LICENSE-noto-kr.txt","fonts/LICENSE-old-standard-tt.txt","fonts/LICENSE-oswald.txt","fonts/LICENSE-playfair-display.txt","fonts/LICENSE-prata.txt","fonts/LICENSE-russo-one.txt","fonts/LICENSE-source-serif-pro.txt","fonts/LICENSE-tex-gyre.txt","fonts/abril-fatface-latin-400-normal.woff2","fonts/abril-fatface-latin-ext-400-normal.woff2","fonts/alegreya-latin-400-italic.otf","fonts/alegreya-latin-400-normal.otf","fonts/alegreya-latin-700-italic.otf","fonts/alegreya-latin-700-normal.otf","fonts/anton-latin-400-normal.woff2","fonts/anton-latin-ext-400-normal.woff2","fonts/bebas-neue-latin-400-normal.woff2","fonts/bebas-neue-latin-ext-400-normal.woff2","fonts/cinzel-latin-900-normal.woff2","fonts/cinzel-latin-ext-900-normal.woff2","fonts/courier-prime-latin-400-italic.woff2","fonts/courier-prime-latin-400-normal.woff2","fonts/courier-prime-latin-700-italic.woff2","fonts/courier-prime-latin-700-normal.woff2","fonts/courier-prime-latin-ext-400-italic.woff2","fonts/courier-prime-latin-ext-400-normal.woff2","fonts/courier-prime-latin-ext-700-italic.woff2","fonts/courier-prime-latin-ext-700-normal.woff2","fonts/forum-cyrillic-400-normal.woff2","fonts/gelasio-latin-400-italic.ttf","fonts/gelasio-latin-400-normal.ttf","fonts/gelasio-latin-700-italic.ttf","fonts/gelasio-latin-700-normal.ttf","fonts/iAWriterQuattroS-Bold.woff2","fonts/iAWriterQuattroS-BoldItalic.woff2","fonts/iAWriterQuattroS-Italic.woff2","fonts/iAWriterQuattroS-Regular.woff2","fonts/ibm-plex-mono-bold.ttf","fonts/ibm-plex-mono-bolditalic.ttf","fonts/ibm-plex-mono-italic.ttf","fonts/ibm-plex-mono-regular.ttf","fonts/josefin-sans-latin-600-normal.woff2","fonts/josefin-sans-latin-700-normal.woff2","fonts/josefin-sans-latin-ext-600-normal.woff2","fonts/josefin-sans-latin-ext-700-normal.woff2","fonts/jost-latin-400-italic.ttf","fonts/jost-latin-400-normal.ttf","fonts/jost-latin-700-italic.ttf","fonts/jost-latin-700-normal.ttf","fonts/libre-baskerville-latin-400-italic.ttf","fonts/libre-baskerville-latin-400-normal.ttf","fonts/libre-baskerville-latin-700-normal.ttf","fonts/libre-baskerville-latin-700-normal.woff2","fonts/libre-baskerville-latin-ext-700-normal.woff2","fonts/libre-bodoni-latin-400-italic.otf","fonts/libre-bodoni-latin-400-normal.otf","fonts/libre-bodoni-latin-700-normal.otf","fonts/lora-cyrillic-400-italic.woff2","fonts/lora-cyrillic-400-normal.woff2","fonts/lora-cyrillic-700-italic.woff2","fonts/lora-cyrillic-700-normal.woff2","fonts/marck-script-cyrillic-400-normal.woff2","fonts/merriweather-cyrillic-400-italic.woff2","fonts/merriweather-cyrillic-400-normal.woff2","fonts/merriweather-cyrillic-700-italic.woff2","fonts/merriweather-cyrillic-700-normal.woff2","fonts/noto-sans-kr-hangul-900-normal.woff2","fonts/noto-sans-kr-hangul-var.woff2","fonts/noto-serif-kr-hangul-900-normal.woff2","fonts/noto-serif-kr-hangul-var.woff2","fonts/old-standard-tt-cyrillic-400-italic.woff2","fonts/old-standard-tt-cyrillic-400-normal.woff2","fonts/old-standard-tt-cyrillic-700-normal.woff2","fonts/oswald-cyrillic-500-normal.woff2","fonts/oswald-cyrillic-700-normal.woff2","fonts/oswald-latin-700-normal.woff2","fonts/oswald-latin-ext-700-normal.woff2","fonts/playfair-display-cyrillic-900-italic.woff2","fonts/playfair-display-cyrillic-900-normal.woff2","fonts/playfair-display-latin-400-italic.woff2","fonts/playfair-display-latin-700-normal.woff2","fonts/playfair-display-latin-900-italic.woff2","fonts/playfair-display-latin-900-normal.woff2","fonts/playfair-display-latin-ext-400-italic.woff2","fonts/playfair-display-latin-ext-700-normal.woff2","fonts/playfair-display-latin-ext-900-italic.woff2","fonts/playfair-display-latin-ext-900-normal.woff2","fonts/prata-cyrillic-400-normal.woff2","fonts/russo-one-cyrillic-400-normal.woff2","fonts/source-serif-pro-latin-400-italic.otf","fonts/source-serif-pro-latin-400-normal.otf","fonts/source-serif-pro-latin-700-italic.otf","fonts/source-serif-pro-latin-700-normal.otf","fonts/texgyrechorus-latin-400-normal.otf","fonts/texgyrepagella-latin-400-italic.otf","fonts/texgyrepagella-latin-400-normal.otf","fonts/texgyrepagella-latin-700-italic.otf","fonts/texgyrepagella-latin-700-normal.otf","hunspell/hunspell.web.js","hunspell/index.js","i18n.js","icons/icon-1024.png","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","index.html","jszip.min.js","locales/_template.json","locales/de-CH.json","locales/de.json","locales/el.json","locales/en.json","locales/es.json","locales/fr-CA.json","locales/fr.json","locales/hu.json","locales/it.json","locales/ko.json","locales/nl.json","locales/pl.json","locales/pt-PT.json","locales/pt.json","locales/ro.json","locales/ru.json","locales/tr.json","locales/uk.json","locales/vi.json","manifest.webmanifest","pocket-bridge.js","pocket-spell.js","pocket.css","print/LICENSE-pagedjs.txt","print/hyphen/LICENSE-hyphen","print/hyphen/hyphen.js","print/hyphen/patterns/en-gb.js","print/hyphen/patterns/en-us.js","print/paged.polyfill.js","styles.css"];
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
