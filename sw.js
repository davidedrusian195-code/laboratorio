// Generato da tools/build-sw.js — non modificare a mano.
const CACHE = 'lab-bbf49e7104';
const FILES = ["./","css/app.css","css/chess.css","css/cyber.css","css/spanish.css","data/chess/endings.js","data/chess/openings.js","data/chess/principles.js","data/chess/tactics.js","data/cyber/python.js","data/cyber/term.js","data/cyber/vm.js","data/cyber/web.js","data/spanish/phrasebook.js","data/spanish/units-1.js","data/spanish/units-2.js","data/spanish/units-3.js","data/spanish/units-4.js","data/spanish/verbs.js","icons/icon-180.png","icons/icon-192.png","icons/icon-512.png","index.html","js/app.js","js/chess-board.js","js/chess-engine.js","js/chess-pieces.js","js/chess.js","js/cyber-cmds.js","js/cyber-git.js","js/cyber-pyrun.js","js/cyber-shell.js","js/cyber-util.js","js/cyber.js","js/spanish.js","js/stats.js","js/sync.js","manifest.webmanifest","vendor/chess/chess.js","vendor/pyodide/pyodide-lock.json","vendor/pyodide/pyodide.asm.js","vendor/pyodide/pyodide.asm.wasm","vendor/pyodide/pyodide.mjs","vendor/pyodide/python_stdlib.zip","vendor/stockfish/Copying.txt","vendor/stockfish/stockfish-17.1-lite-single-03e3232.js","vendor/stockfish/stockfish-17.1-lite-single-03e3232.wasm"];
self.addEventListener('install', e => {
  // cache: 'reload' scavalca la cache HTTP del browser, così non si salvano file vecchi
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
// Librerie pesanti (vendor/): prima la cache. Tutto il resto: prima la rete (aggiornamenti subito), cache se offline o lenta.
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  if (url.pathname.includes('/vendor/')) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(hit => hit || fetch(req)));
    return;
  }
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const net = fetch(req, { cache: 'no-cache' }).then(r => { if (r.ok) cache.put(req, r.clone()); return r; });
    const timeout = new Promise(r => setTimeout(r, 3000));
    try {
      const r = await Promise.race([net, timeout]);
      if (r) return r;
    } catch (err) {}
    const hit = await cache.match(req, { ignoreSearch: true }) || (req.mode === 'navigate' ? await cache.match('./') : null);
    if (hit) return hit;
    try { return await net; } catch (err) { return Response.error(); }
  })());
});
