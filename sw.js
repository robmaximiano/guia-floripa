// Offline: guarda o site, o Firebase, os pedaços do mapa já vistos e a última previsão.
const V = 'guia-v7', EXTRAS = 'guia-extras-v2';
const BASE = ['./', 'index.html', 'style.css', 'app.js', 'dados.js', 'geo.js', 'clima.js', 'nuvem.js', 'config.js', 'manifest.webmanifest', 'vendor/leaflet.js', 'vendor/leaflet.css', 'icones/icone-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x !== EXTRAS).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const guarda = async (nome, chave, r) => { const c = await caches.open(nome); await c.put(chave, r); if (nome === EXTRAS) { const k = await c.keys(); if (k.length > 700) await Promise.all(k.slice(0, 100).map(x => c.delete(x))); } };
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.hostname.endsWith('open-meteo.com')) {
    const chave = e.request.url;
    e.respondWith(fetch(e.request).then(async r => {
      if (r.ok) { const corpo = await r.clone().text(); e.waitUntil(guarda(EXTRAS, chave, new Response(corpo, { headers: { 'content-type': 'application/json', 'x-guia-cache': String(Date.now()) } }))); }
      return r;
    }).catch(async () => (await caches.match(chave)) ?? Response.error()));
  } else if (u.hostname === 'tile.openstreetmap.org' || (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/'))) {
    e.respondWith(caches.match(e.request).then(c => c ?? fetch(e.request).then(r => { if (r.ok) e.waitUntil(guarda(EXTRAS, e.request, r.clone())); return r; })));
  } else if (u.origin === location.origin) {
    e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => { if (r.ok) e.waitUntil(guarda(V, e.request, r.clone())); return r; }).catch(() => caches.match(e.request, { ignoreSearch: true })));
  }
});
