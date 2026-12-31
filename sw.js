// O site abre da cópia guardada, inteira e sempre da mesma versão. Versão nova só entra completa.
// MUDE O NÚMERO DE V A CADA PUBLICAÇÃO, senão ninguém recebe a versão nova.
// Offline: guarda o site, o Firebase, os pedaços do mapa já vistos e a última previsão.
const V = 'guia-v9', EXTRAS = 'guia-extras-v2';
const BASE = ['./', 'index.html', 'style.css', 'app.js', 'dados.js', 'geo.js', 'fotos.js', 'clima.js', 'nuvem.js', 'config.js', 'manifest.webmanifest', 'vendor/leaflet.js', 'vendor/leaflet.css', 'icones/icone-192.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(BASE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x !== V && x !== EXTRAS).map(x => caches.delete(x)))).then(() => self.clients.claim())));
const guarda = async (nome, chave, r) => { const c = await caches.open(nome); await c.put(chave, r); if (nome === EXTRAS) { const k = await c.keys(); if (k.length > 700) await Promise.all(k.slice(0, 100).map(x => c.delete(x))); } };
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  const u = new URL(e.request.url);
  if (u.hostname.endsWith('open-meteo.com')) {
    const chave = e.request.url;
    const rede = fetch(e.request).then(async r => {
      if (r.ok) { const corpo = await r.clone().text(); e.waitUntil(guarda(EXTRAS, chave, new Response(corpo, { headers: { 'content-type': 'application/json', 'x-guia-cache': String(Date.now()) } }))); }
      return r;
    });
    // Sinal fraco: se a rede não responder em 6 segundos, usa a última previsão salva
    const espera = new Promise(ok => setTimeout(ok, 6000)).then(() => caches.match(chave)).then(c => c ?? rede);
    e.waitUntil(rede.catch(() => {})); e.respondWith(Promise.race([rede.catch(async () => (await caches.match(chave)) ?? Response.error()), espera.catch(() => Response.error())]));
  } else if (u.hostname === 'tile.openstreetmap.org' || (u.hostname === 'www.gstatic.com' && u.pathname.startsWith('/firebasejs/'))) {
    e.respondWith(caches.match(e.request).then(c => c ?? fetch(e.request).then(r => { if (r.ok) e.waitUntil(guarda(EXTRAS, e.request, r.clone())); return r; })));
  } else if (u.origin === location.origin) {
    e.respondWith(caches.open(V).then(c => c.match(e.request.mode === 'navigate' && u.pathname === new URL('./', location).pathname ? 'index.html' : e.request, { ignoreSearch: true })).then(c => c ?? fetch(e.request)));
  }
});
