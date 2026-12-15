// Tiene una copia del gioco per giocare senza rete. Prima la rete, poi la copia: gli aggiornamenti arrivano subito.
const COPIA = 'ventura';
self.addEventListener('install', (e) => e.waitUntil((async () => {
  const elenco = await (await fetch('elenco.json', { cache: 'no-cache' })).json();
  await (await caches.open(COPIA)).addAll(['./', ...elenco]);
  await self.skipWaiting();
})()));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith((async () => {
    const copia = await caches.open(COPIA);
    try { const r = await fetch(e.request); if (r.ok) copia.put(e.request, r.clone()); return r; } catch { return (await copia.match(e.request, { ignoreSearch: true })) || Response.error(); }
  })());
});
