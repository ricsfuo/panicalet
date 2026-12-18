// Tiene una copia del gioco per giocare senza rete. Prima la rete, poi la copia: gli aggiornamenti arrivano subito.
// Alla rete si chiede sempre se il file e' cambiato (cache 'no-cache'): senza, il browser si teneva per 10 minuti i file di GitHub Pages
// e una correzione appena pubblicata non arrivava. Se il file e' uguale, il sito risponde solo «uguale» (304) e costa pochissimo.
const COPIA = 'ventura';
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const elenco = await (await fetch('elenco.json', { cache: 'no-cache' })).json();
  await (await caches.open(COPIA)).addAll(['./', ...elenco].map((u) => new Request(u, { cache: 'reload' })));
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const copia = await caches.open(COPIA);
    try { const r = await fetch(e.request.url, { cache: 'no-cache' }); if (r.ok) copia.put(e.request, r.clone()); return r; } catch { return (await copia.match(e.request, { ignoreSearch: true })) || Response.error(); }
  })());
});
