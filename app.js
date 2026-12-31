import { PONTOS, FONTES, COMECAR, PET_PADRAO, PESQUISA } from './dados.js';
import { GEO, DIVISAS, TOM2 } from './geo.js';
import * as nuvem from './nuvem.js';
import * as clima from './clima.js';
const $ = s => document.querySelector(s), corpo = $('#corpo'), porId = Object.fromEntries(PONTOS.map(p => [p.id, p]));
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// Da chegada à saída. Em todos, mais à direita é melhor, por isso a média faz sentido.
const NOTAS = {
  acesso: ['Acesso', ['Muito difícil', 'Difícil', 'Razoável', 'Fácil', 'Muito fácil']],
  percurso: ['Percurso', ['Péssimo', 'Ruim', 'Ok', 'Bom', 'Ótimo']],
  paisagem: ['Paisagem', ['Sem graça', 'Simples', 'Bonita', 'Linda', 'Incrível']],
  mar: ['Mar', ['Ruim', 'Fraco', 'Ok', 'Bom', 'Perfeito']],
  lotacao: ['Lotação', ['Lotado', 'Cheio', 'Médio', 'Tranquilo', 'Vazio']],
  custo: ['Custo-benefício', ['Não vale', 'Fraco', 'Justo', 'Bom', 'Vale muito']],
};
const criterios = p => p.tipo === 'praia' ? ['acesso', 'paisagem', 'mar', 'lotacao', 'custo'] : ['acesso', 'percurso', 'paisagem', 'lotacao', 'custo'];
const notaDe = (id, k) => { const v = est.meus[id]?.notas?.[k]; return v >= 1 && v <= 5 ? v : 0; };
const media = id => { const v = criterios(porId[id]).map(k => notaDe(id, k)).filter(Boolean); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
const SINAL = { bom: 'Bom', atencao: 'Atenção', evite: 'Evite' }, STATUS = { quero: 'Quero ir', fui: 'Já fui' };
const SELO = { fui: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.500l4 4 8-9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>', quero: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l2.100 4.600 5 .6-3.700 3.400 1 4.900-4.400-2.500-4.400 2.500 1-4.900L4.900 10.200l5-.6Z" fill="currentColor"/></svg>' };
const CENTRO = { Norte: [-27.45, -48.45], Centro: [-27.59, -48.52], Leste: [-27.58, -48.44], Sul: [-27.74, -48.52], Continente: [-27.6, -48.59] };
const est = { vista: 'explorar', aberta: null, user: null, meus: {}, tipo: '', status: '', regiao: '', dia: 0, hora: 10, diaM: 0, tipoM: 'praia', cores: null, zerar: false, previsao: null };
const num = (x, c = 0) => x == null || !isFinite(x) ? 'sem dado' : x.toLocaleString('pt-BR', { maximumFractionDigits: c, minimumFractionDigits: c });
const tres = () => innerWidth >= 1440, livre = () => !est.aberta || tres(), normal = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), largo = () => innerWidth >= 860;
const tarde = () => clima.horaAgora() >= 17; est.diaM = tarde() ? 1 : 0; // no fim do dia, já mostra amanhã
// Esconder o que já visitei: preferência de tela, lembrada só neste aparelho. As marcações continuam na nuvem.
try { est.esconder = localStorage.getItem('esconder-fui') === '1'; } catch { est.esconder = false; }
const lembrar = v => { est.esconder = v; try { localStorage.setItem('esconder-fui', v ? '1' : '0'); } catch { /* sem armazenamento, vale até fechar */ } };
const fui = p => est.meus[p.id]?.status === 'fui', escondido = p => est.esconder && fui(p) && est.status !== 'fui';
const maiuscula = t => t.charAt(0).toUpperCase() + t.slice(1);
let tAviso; const avisar = m => { const a = $('#aviso'); a.textContent = m; a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => { a.hidden = true; }, 5000); };
const quando = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });

// Mapa: cada praia é uma faixa tocável e cada trilha é um caminho tocável
const mapa = L.map('mapa', { zoomControl: false, zoomSnap: 0.5 }).setView([-27.61, -48.48], 10.5);
const lupa = L.control.zoom({ position: 'topright' }); if (largo()) lupa.addTo(mapa);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(mapa);
const cor = n => `var(--${n})`, formas = {}, rotulos = L.layerGroup().addTo(mapa), pontas = L.layerGroup().addTo(mapa);
const limites = id => L.latLngBounds(GEO[id].c.flat());
const meio = id => { const c = GEO[id].c.reduce((a, b) => b.length > a.length ? b : a); if (GEO[id].k === 'l') return c[c.length >> 1]; const m = limites(id).getCenter(); return c.reduce((a, b) => (b[0] - m.lat) ** 2 + (b[1] - m.lng) ** 2 < (a[0] - m.lat) ** 2 + (a[1] - m.lng) ** 2 ? b : a); };
const centro = p => GEO[p.id] ? meio(p.id) : est.meus[p.id]?.pos ? [est.meus[p.id].pos.lat, est.meus[p.id].pos.lon] : p.lat != null ? [p.lat, p.lon] : CENTRO[p.regiao];
function criar(p) {
  const g = GEO[p.id]; if (!g) return;
  const mk = o => g.k === 'p' ? L.polygon(g.c, o) : L.polyline(g.c, o);
  const base = mk({ interactive: false, lineCap: 'round', lineJoin: 'round' }), topo = mk({ interactive: false, lineCap: 'round', lineJoin: 'round' }), toque = mk({ weight: 26, opacity: 0, fillOpacity: 0, lineCap: 'round' });
  toque.on('click', e => { L.DomEvent.stop(e); abrir(p.id); }).on('mouseover', () => realce(p.id)).on('mouseout', () => realce(null));
  formas[p.id] = { base, topo, toque, grupo: L.layerGroup([base, topo, toque]) };
}
PONTOS.forEach(criar);
// Lugares sem contorno: quando a pessoa guarda o local pelo GPS, viram um ponto no mapa (eu: 1)
function meusLocais() {
  for (const p of PONTOS) {
    const pos = est.meus[p.id]?.pos, g = GEO[p.id]; if (g && !g.eu) continue;
    if (g && (!pos || g.c[0][0][0] !== pos.lat || g.c[0][0][1] !== pos.lon)) { formas[p.id].grupo.remove(); delete formas[p.id]; delete GEO[p.id]; }
    if (pos && !GEO[p.id]) { GEO[p.id] = { k: 'l', eu: 1, c: [[[pos.lat, pos.lon], [pos.lat + 1e-5, pos.lon]]] }; criar(p); }
  }
}
let passando = null; const realce = id => { if (!matchMedia('(hover:hover)').matches || passando === id) return; const a = passando; passando = id; [a, id].forEach(x => x && formas[x] && estilo(porId[x])); };
function visiveis() {
  const b = normal($('#busca').value.trim());
  return PONTOS.filter(p => p.id === est.aberta || ((!b || normal(p.nome).includes(b)) && (!est.tipo || p.tipo === est.tipo) && (!est.regiao || p.regiao === est.regiao) && (!est.status || est.meus[p.id]?.status === est.status) && (b || !escondido(p))));
}
function estilo(p) {
  const f = formas[p.id], z = mapa.getZoom(), sel = est.aberta === p.id, h = passando === p.id, apaga = est.aberta && !sel && !h, s = est.meus[p.id]?.status;
  const c = est.cores && !est.aberta ? cor(est.cores[p.id] ?? 'cinza') : cor(s || (TOM2.includes(p.id) ? 'praia2' : p.tipo)), w = (GEO[p.id].eu ? 15 : p.tipo === 'praia' ? (z < 12 ? 6 : z < 14 ? 5 : 3) : z < 12 ? 2.5 : 4) + (sel ? 3 : h ? 2 : 0), op = apaga ? 0.35 : p.osm && p.tipo === 'trilha' ? 0.8 : 1;
  f.base.setStyle({ color: cor('carta'), weight: w + (sel ? 6 : 3), opacity: op * 0.9, fill: false });
  f.topo.setStyle({ color: c, weight: w, opacity: op, fillColor: c, fillOpacity: p.tipo === 'praia' ? op * 0.45 : 0, dashArray: p.fechada ? '2 8' : p.tipo === 'trilha' && p.osm ? '6 7' : GEO[p.id].a && z >= 13 ? '12 9' : null });
  if (sel) { f.base.bringToFront(); f.topo.bringToFront(); f.toque.bringToFront(); }
}
function desenhar() {
  meusLocais();
  const v = new Set(visiveis().map(p => p.id));
  for (const id in formas) { if (v.has(id)) { formas[id].grupo.addTo(mapa); estilo(porId[id]); } else formas[id].grupo.remove(); }
  rotular();
}
function rotular() {
  rotulos.clearLayers(); const z = mapa.getZoom(), b = mapa.getBounds(), postos = [], ordem = Object.fromEntries(COMECAR.map(([id], i) => [id, i])), v = visiveis(), ids = new Set(v.map(p => p.id));
  if (z >= 10.5) for (const [a, o, ang, x, y] of DIVISAS) if (ids.has(x) && ids.has(y)) L.marker([a, o], { interactive: false, keyboard: false, icon: L.divIcon({ className: 'divisa', html: `<i style="transform:rotate(${ang}deg);height:${z < 12 ? 14 : 24}px"></i>`, iconSize: [0, 0] }) }).addTo(rotulos);
  for (const p of v) { const s = est.meus[p.id]?.status; if (s && GEO[p.id]) L.marker(meio(p.id), { keyboard: false, zIndexOffset: 500, title: `${p.nome}: ${STATUS[s]}`, icon: L.divIcon({ className: 'selo ' + s, html: SELO[s], iconSize: [24, 24] }) }).on('click', () => abrir(p.id)).addTo(rotulos); }
  if (z < 10.5) return;
  const peso = p => (p.id === est.aberta ? -9 : 0) + (ordem[p.id] != null ? 0 : p.osm ? 4 : p.tipo === 'trilha' ? 2 : 1);
  for (const p of v.filter(p => GEO[p.id] && (p.tipo === 'praia' ? !p.osm || z >= 12.5 : z >= (p.osm ? 14 : 13)) && !(p.id === est.aberta && p.tipo === 'trilha' && !GEO[p.id].eu)).sort((a, c) => peso(a) - peso(c))) {
    const m = meio(p.id); if (!b.contains(m)) continue; const q = mapa.latLngToContainerPoint(m), nome = p.nome.replace(/ \(.*/, '').replace(/^Praia (do|da|de|dos) /, ''), w = nome.length * 7.4 + 14, r = [q.x + 9, q.y - 9, q.x + 9 + w, q.y + 9];
    if (postos.some(o => r[0] < o[2] && r[2] > o[0] && r[1] < o[3] && r[3] > o[1])) continue; postos.push(r);
    L.marker(m, { keyboard: false, icon: L.divIcon({ className: 'rot ' + p.tipo, html: esc(nome), iconAnchor: [est.meus[p.id]?.status ? -17 : -9, 8] }) }).on('click', () => abrir(p.id)).addTo(rotulos);
  }
}
mapa.on('zoomend', () => { for (const id in formas) if (mapa.hasLayer(formas[id].grupo)) estilo(porId[id]); }).on('moveend', () => { rotular(); if (est.vista === 'explorar' && livre()) { clearTimeout(mapa._t); mapa._t = setTimeout(explorar, 150); } }).on('click', () => est.aberta && fechar());
const folga = () => largo() ? { paddingTopLeft: [nivel ? 470 : 70, 50], paddingBottomRight: [tres() ? 530 : 80, 50] } : { paddingTopLeft: [36, 150], paddingBottomRight: [36, ALT()[Math.min(nivel, 1)] + $('nav').offsetHeight + 24] };
const tudo = () => PONTOS.filter(p => GEO[p.id]).reduce((b, p) => b.extend(limites(p.id)), L.latLngBounds([]));
const enquadrar = b => mapa.flyToBounds(b, { ...folga(), maxZoom: 16, duration: matchMedia('(prefers-reduced-motion:reduce)').matches ? 0 : 0.7 });
function marcarPontas(p) {
  pontas.clearLayers(); const g = p && GEO[p.id]; if (!g || g.eu || p.tipo !== 'trilha') return; const c = g.c[0], [a, z] = nomesPontas(g);
  [[c[0], a, ''], [c.at(-1), z, 'fim']].forEach(([ll, t, k]) => { L.marker(ll, { interactive: false, icon: L.divIcon({ className: '', html: `<div class="bola ${k}"></div>`, iconSize: [16, 16] }) }).addTo(pontas); L.marker(ll, { interactive: false, icon: L.divIcon({ className: 'ponta', html: `<b>${t}</b>`, iconAnchor: [0, 0] }) }).addTo(pontas); });
}
const nomesPontas = g => g.s === 0 ? ['Ponta A', 'Ponta B'] : ['Início', 'Fim'];

// Celular: abas fixas embaixo e painel que abre e fecha. Computador: painel lateral que recolhe.
const area = () => innerHeight - $('nav').offsetHeight, ALT = () => [0, Math.round(area() * 0.48), area() - 78]; let nivel = 1;
function altura(n) {
  nivel = n; const h = ALT()[n], r = document.documentElement.style; r.setProperty('--h', h + 'px'); r.setProperty('--base', (n === 2 ? ALT()[1] : h) + 'px');
  document.body.classList.toggle('fechado', n === 0); $('#painel').inert = n === 0;
  $('#dobrar').setAttribute('aria-label', n ? 'Recolher painel' : 'Abrir painel'); $('#dobrar').setAttribute('aria-expanded', String(n > 0)); pilula();
}
const pilula = () => { $('#abrir').textContent = est.aberta ? `Ver ficha: ${porId[est.aberta].nome.replace(/ \(.*/, '')}` : 'Ver lista'; };
{ let y0 = null, h0, mexeu; const p = $('#painel'), pega = $('#puxador');
  pega.addEventListener('pointerdown', e => { y0 = e.clientY; h0 = p.offsetHeight; mexeu = false; pega.setPointerCapture(e.pointerId); });
  pega.addEventListener('pointermove', e => { if (y0 == null || (!mexeu && Math.abs(e.clientY - y0) < 6)) return; mexeu = true; document.body.classList.add('arrasta'); document.documentElement.style.setProperty('--h', Math.max(0, Math.min(ALT()[2], h0 + y0 - e.clientY)) + 'px'); });
  for (const t of ['pointerup', 'pointercancel']) pega.addEventListener(t, () => { if (y0 != null && mexeu) { document.body.classList.remove('arrasta'); const h = p.offsetHeight; altura(ALT().map((x, k) => [Math.abs(x - h), k]).sort((x, y) => x[0] - y[0])[0][1]); } y0 = null; });
  pega.addEventListener('click', () => { if (!mexeu) altura(nivel === 2 ? 1 : 2); mexeu = false; });
}
// Telas largas ganham uma terceira coluna, à direita, para a ficha
let formato = [largo(), tres()].join(); document.body.classList.toggle('tres', tres());
addEventListener('resize', () => { const f = [largo(), tres()].join(); if (f === formato) return altura(nivel); formato = f; document.body.classList.toggle('tres', tres()); largo() ? lupa.addTo(mapa) : lupa.remove(); altura(1); guardarRascunho(); $('#detalhe').innerHTML = ''; corpo.innerHTML = ''; if (livre()) ver(est.vista); if (est.aberta) ficha(porId[est.aberta]); else inicio(); });
let eu = null; // posição da pessoa, só quando ela toca no botão
mapa.on('locationfound', e => { eu?.remove(); eu = L.layerGroup([L.circle(e.latlng, { radius: Math.min(e.accuracy, 500), weight: 0, fillColor: '#2f6fde', fillOpacity: 0.15, interactive: false }), L.circleMarker(e.latlng, { radius: 8, weight: 3, color: '#fff', fillColor: '#2f6fde', fillOpacity: 1, interactive: false })]).addTo(mapa); enquadrar(e.latlng.toBounds(1500)); }).on('locationerror', () => avisar('Não consegui sua localização. Libere o acesso no navegador.'));

// Listas
function mini(p) {
  const g = GEO[p.id], cls = `mini ${p.tipo} ${est.meus[p.id]?.status ?? ''}`; if (!g) return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="3 4"/></svg>`;
  const b = limites(p.id), k = Math.cos(27.6 * Math.PI / 180), w = (b.getEast() - b.getWest()) * k, h = b.getNorth() - b.getSouth(), s = 28 / Math.max(w, h, 1e-6);
  const d = g.c.map(c => 'M' + c.filter((_, i) => c.length < 60 || i % Math.ceil(c.length / 60) === 0 || i === c.length - 1).map(([a, o]) => `${(16 + ((o - b.getWest()) * k - w / 2) * s).toFixed(1)} ${(16 + (b.getNorth() - a - h / 2) * s).toFixed(1)}`).join('L')).join('');
  return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><path d="${d}" fill="${g.k === 'p' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const dist = p => p.dist ?? (GEO[p.id]?.km ? `${num(GEO[p.id].km, GEO[p.id].km < 1 ? 2 : 1)} km` : null);
const resumo = p => [p.regiao, p.fechada ? 'fechada' : p.tipo === 'trilha' ? [p.dif, dist(p), p.dur?.toLowerCase()].filter(Boolean).join(', ') : p.mar ?? p.perfil?.join(', '), p.osm ? 'sem ficha, confirme antes' : '', GEO[p.id] ? '' : 'sem local confirmado'].filter(Boolean).join(' · ');
const item = (p, sub, fim) => `<button class="item${est.aberta === p.id ? ' sel' : ''}" data-abrir="${p.id}">${mini(p)}<span><strong>${esc(p.nome)}</strong><small>${esc(sub ?? resumo(p))}</small></span>${fim ?? etiqueta(p.id)}</button>`;
const etiqueta = id => { const s = est.meus[id]?.status, m = media(id); return s ? `<b class="tag ${s}">${s === 'fui' && m ? num(m, 1) : STATUS[s]}${s === 'fui' && m ? '<small>sua nota</small>' : ''}</b>` : ''; };
const contar = () => { if (!!$('#chips [data-esconder]') !== PONTOS.some(fui)) chips(); ['quero', 'fui'].forEach(s => { const b = $(`[data-chip=status][data-val=${s}]`); if (b) b.innerHTML = rotStatus(s); }); };
const rotStatus = s => { const n = Object.values(est.meus).filter(m => m.status === s).length; return `<span class="selo ${s}">${SELO[s]}</span>${STATUS[s]}${n ? ` <em>${n}</em>` : ''}`; };
function chips() {
  const b = (k, v, t) => `<button data-chip="${k}" data-val="${v}" aria-pressed="${String(est[k]) === v}">${t}</button>`, ativos = (est.regiao ? 1 : 0) + (est.esconder && PONTOS.some(fui) ? 1 : 0);
  $('#chips').innerHTML = b('tipo', 'praia', 'Praias') + b('tipo', 'trilha', 'Trilhas') + b('status', 'quero', rotStatus('quero')) + b('status', 'fui', rotStatus('fui')) +
    `<button id="mais" aria-label="Mais filtros${ativos ? `, ${ativos} ligado` : ''}" aria-expanded="${!!est.mais}" class="${ativos ? 'ligado' : ''}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M18 7h2M4 17h2M11 17h9" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"/><circle cx="15.500" cy="7" r="2.500" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="8.500" cy="17" r="2.500" fill="none" stroke="currentColor" stroke-width="2"/></svg></button>
    <div id="outros" class="${est.mais ? 'aberto' : ''}"><select id="fRegiao" aria-label="Região"><option value="">Toda a cidade</option>${Object.keys(CENTRO).map(r => `<option ${est.regiao === r ? 'selected' : ''}>${r}</option>`).join('')}</select>${PONTOS.some(fui) ? `<button data-esconder aria-pressed="${est.esconder}">Esconder visitados</button>` : ''}</div>`;
}
function explorar() {
  const v = visiveis(), b = mapa.getBounds(), dentro = v.filter(p => GEO[p.id] && b.intersects(limites(p.id))), fora = v.filter(p => GEO[p.id] && !dentro.includes(p)), sem = v.filter(p => !GEO[p.id]), y = corpo.scrollTop, ocultos = $('#busca').value.trim() ? 0 : PONTOS.filter(p => escondido(p) && p.id !== est.aberta).length;
  const sec = (t, l) => l.length ? `<h3>${t} (${l.length})</h3>${l.map(p => item(p)).join('')}` : '';
  corpo.innerHTML = (ocultos ? `<div class="nota-osm">${ocultos === 1 ? '1 lugar visitado escondido' : `${ocultos} lugares visitados escondidos`}. <button data-esconder>Mostrar</button></div>` : '') + (v.length ? '' : '<p>Nada encontrado. Tire algum filtro.</p>') + sec('Nesta área do mapa', dentro) + sec('Fora da área', fora) + sec('Sem local confirmado no mapa', sem); corpo.scrollTop = y;
}
const AVISO = '<p class="leve">O semáforo é uma estimativa automática. No mar, vale a bandeira dos guarda-vidas. Previsão: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. Água: <a href="https://balneabilidade.ima.sc.gov.br/" target="_blank" rel="noopener">IMA</a>.</p>';
async function melhores(forcar) {
  const p = (k, v, t) => `<button data-m="${k}" data-val="${v}" aria-pressed="${String(est[k]) === v}">${t}</button>`;
  const topo = `<h2>Melhores para ${est.diaM ? 'amanhã' : 'hoje'}</h2><div class="linha">${p('diaM', '0', 'Hoje') + p('diaM', '1', 'Amanhã') + p('tipoM', 'praia', 'Praias') + p('tipoM', 'trilha', 'Trilhas')}</div>`;
  corpo.innerHTML = topo + '<p>Buscando a previsão...</p>';
  try {
    const todos = PONTOS.filter(p => !p.osm), d = await clima.grade(todos.map(p => ({ id: p.id, c: centro(p) })), forcar), dia = clima.diaLocal(est.diaM); if (est.vista !== 'melhores' || !livre()) return;
    const l = todos.filter(p => p.tipo === est.tipoM && !escondido(p) && (!est.regiao || p.regiao === est.regiao)).map(p => [p, clima.avaliar(p, d.por[p.id], dia)]).filter(x => x[1]), sens = l.map(x => x[1].sens).filter(x => x != null).sort((x, y) => x - y), fresco = est.tipoM === 'praia' && sens.length && sens[sens.length >> 1] < 24;
    l.sort((a, b) => b[1].nota - a[1].nota || (fresco ? b[1].sens - a[1].sens : 0) || a[0].nome.localeCompare(b[0].nome));
    est.cores = Object.fromEntries(l.map(([p, a]) => [p.id, a.sinal])); desenhar();
    corpo.innerHTML = topo + `<p class="leve">O mapa está colorido pela mesma nota. Em cinza, lugares ainda sem ficha pesquisada. Previsão de ${quando(d.quando)}${d.offline ? ', salva, sem internet' : ''}, das 8h às 18h.</p>` + (fresco ? '<div class="nota-osm"><b>Dia mais fresco.</b> As praias abrigadas do vento, onde a sensação na areia é melhor, sobem na lista.</div>' : '') + l.map(([p, a]) => item(p, (p.tipo === 'praia' ? `Sensação ${num(a.sens)}°, ${a.lado}. ` : '') + (a.motivos.length ? maiuscula(a.motivos.join(', ')) + '.' : ''), `<b class="sinal ${a.sinal}">${SINAL[a.sinal]}</b>`)).join('') + '<div class="linha"><button data-atualizar>Atualizar previsão</button></div>' + AVISO;
  } catch (e) { console.warn(e); if (est.vista === 'melhores' && livre()) corpo.innerHTML = topo + '<p>Não consegui buscar a previsão. Confira a internet.</p><button data-atualizar>Tentar de novo</button>'; }
}
function comecar() {
  const g = t => COMECAR.filter(([id]) => porId[id].tipo === t).map(([id, m]) => item(porId[id], m)).join('');
  corpo.innerHTML = `<h2>Por onde começar</h2><p>Uma seleção minha para quem está conhecendo a ilha, com base nas fontes das fichas.</p><h3>5 praias</h3>${g('praia')}<h3>3 trilhas, nesta ordem</h3>${g('trilha')}<div class="carta"><p><b>Praia:</b> água, protetor solar, chapéu, dinheiro ou cartão, sacola para o lixo.</p><p><b>Trilha:</b> água, lanche, tênis fechado, repelente, protetor, capa de chuva, celular carregado com o mapa já aberto, sacola para o lixo.</p><p><b>Antes de sair:</b> veja a previsão, não vá com chuva, não vá sozinho, avise alguém e fique na trilha marcada. Emergência: Bombeiros, <a href="tel:193">193</a>.</p></div>`;
}
const barra = (t, rot) => { const l = PONTOS.filter(p => p.tipo === t), n = l.filter(fui).length; return `<div class="prog"><span>${rot}</span><b>${n} de ${l.length}</b><i><u style="width:${n / l.length * 100}%"></u></i></div>`; };
const ultimos = n => PONTOS.flatMap(p => comentarios(p.id).map(c => ({ ...c, p }))).sort((x, y) => (y.em ?? '').localeCompare(x.em ?? '')).slice(0, n);
const blocoUltimos = n => { const l = ultimos(n); return l.length ? `<h3>Últimos comentários</h3>${l.map(c => `<button class="recente" data-abrir="${c.p.id}"><strong>${esc(c.p.nome)}</strong><span>${esc(c.t)}</span><small>${c.em ? quando(c.em) : ''}</small></button>`).join('')}` : ''; };
function diario() {
  const top = PONTOS.map(p => [p, media(p.id)]).filter(x => x[1]).sort((x, y) => y[1] - x[1]).slice(0, 5);
  return `<div class="carta">${barra('praia', 'Praias visitadas')}${barra('trilha', 'Trilhas visitadas')}</div>${top.length ? `<h3>Suas melhores notas</h3>${top.map(([p, m]) => item(p, p.regiao, `<b class="tag nota">${num(m, 1)}</b>`)).join('')}` : ''}${blocoUltimos(4)}`;
}
function dados() {
    corpo.innerHTML = '<h2>Meus dados</h2>' + (!nuvem.configurada ? '<div class="alerta">A nuvem ainda não foi configurada, então nada é salvo.</div>' : !est.user ? '<p>Entre com sua conta Google para salvar e ver suas marcações em qualquer aparelho.</p><button class="cheio" data-entrar>Entrar com Google</button>' :
    `<p class="leve">${esc(est.user.email ?? est.user.nome)}. <span id="sinc">${est.pendente ? 'Salvando...' : 'Tudo salvo na nuvem.'}</span></p>${diario()}<h3>Backup</h3><div class="linha"><button data-exportar>Exportar arquivo</button><button data-importar>Importar arquivo</button></div><input type="file" id="arq" accept="application/json,.json" hidden><p class="leve">Importar substitui os lugares que estiverem no arquivo e mantém os outros.</p><h3>Apagar tudo</h3>${est.zerar ? '<div class="alerta"><p>Isso apaga marcações, notas e comentários em todos os aparelhos. Não dá para desfazer.</p><div class="linha"><button class="perigo" data-zerar-sim>Apagar mesmo</button><button data-zerar-nao>Cancelar</button></div></div>' : '<button class="perigo" data-zerar>Apagar todas as minhas anotações</button>'}<h3>Conta</h3><p class="leve">Cada pessoa vê só as próprias marcações. O administrador do site consegue ver, no painel do Firebase, os e-mails de quem entrou e o que foi salvo.</p><button data-sair>Sair</button>`) +
    `<h3>Sobre as informações</h3><p class="leve">Fichas pesquisadas em ${PESQUISA}. Contornos e traçados: © colaboradores do OpenStreetMap, licença ODbL. São colaborativos e podem ter erro: não use como única orientação em trilha.</p>`;
}

// Ficha
function abrir(id) { if (est.aberta === id) return; guardarRascunho(); if (location.hash.slice(1) === id) mostrar(id); else location.hash = id; }
function fechar() { guardarRascunho(); if (location.hash) history.pushState(null, '', location.pathname + location.search); mostrar(null); }
function mostrar(id) {
  guardarRascunho();
  if (id && !porId[id]) id = null; est.aberta = id; est.dia = tarde() ? 1 : 0; est.previsao = null; const p = id && porId[id]; marcarPontas(p);
  document.querySelectorAll('#corpo .item').forEach(b => b.classList.toggle('sel', b.dataset.abrir === id)); est.editando = est.excluindo = null; pilula(); if (!p) { if (tres()) { desenhar(); inicio(); } else ver(est.vista); return; }
  if (!tres()) est.cores = null; if (largo() ? !nivel && !tres() : nivel !== 1) altura(1); desenhar(); pilula(); ficha(p); const alvo = tres() ? $('#detalhe') : corpo; alvo.scrollTop = 0; alvo.focus({ preventScroll: true });
  if (GEO[id]) enquadrar(limites(id));
}
function ficha(p) {
  const praia = p.tipo === 'praia', eu = GEO[p.id]?.eu, g = eu ? null : GEO[p.id], m = est.meus[p.id] ?? {}, falta = [];
  const campos = (praia ? [['Mar', p.mar], ['Perigos', p.perigos], ['Como chegar', p.acesso], ['Estacionamento', p.estac], ['Infraestrutura', p.infra], ['Lotação', p.lotacao], [`Água (${PESQUISA})`, p.agua], ['Cães', p.osm ? null : p.pet ?? PET_PADRAO], ['Naturismo', p.naturismo ?? (p.osm ? null : 'Sem indicação nas fontes consultadas.')], ['Melhor maré', p.mare], ['Melhor época', p.epoca], ['Perfil', p.perfil?.join(', ')]]
    : [['Percurso', p.modo], ['Começa em', p.inicio], ['Termina em', p.destino], ['Como chegar', p.acesso], ['Regras', p.regra], ['Dificuldade', p.dif && false], ['Sombra', p.sombra], ['Trechos expostos', p.exposto], ['Água no caminho', p.agua], ['Sinal de celular', p.sinal], ['Perigos', p.perigos], ['Cães', p.pet ?? 'Proibidos em trilhas de unidade de conservação, que são a maioria.']]).filter(([r, v]) => { if (v === false) return false; if (!v) falta.push(r.replace(/ \(.*/, '').toLowerCase()); return v; });
  if (!praia) for (const [r, v] of [['dificuldade', p.dif], ['duração', p.dur], ['distância', dist(p)]]) if (!v) falta.push(r);
  const nums = praia ? '' : `<div class="nums">${[[dist(p)?.replace(/ \(.*| Outra.*/g, ''), p.dist ? 'distância' : 'medida no mapa, só ida'], [p.dur?.replace('Cerca de ', '~'), 'duração'], [p.dif, 'dificuldade'], [p.desn?.replace('Cerca de ', '~').replace(/,.*/, ''), 'desnível']].filter(x => x[0]).map(([a, b]) => `<div><b>${esc(a)}</b><span>${b}</span></div>`).join('')}</div>`;
  const ini = !praia && g ? g.c[0][0] : null, alvo = ini ? ini.join(',') : encodeURIComponent((p.inicio ?? p.nome) + ', Florianópolis, SC'), c = centro(p);
  (tres() ? $('#detalhe') : corpo).innerHTML = `<div class="cab"><button data-fechar aria-label="Voltar"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5.500 8 12l6.500 6.500" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div><h2 id="nome">${esc(p.nome)}</h2><p class="leve">${praia ? 'Praia' : 'Trilha'} · ${p.regiao}</p></div></div>
  ${p.fechada ? `<div class="alerta"><b>Trilha fechada.</b> ${esc(p.fechada)}</div>` : ''}${p.osm ? `<div class="nota-osm">${praia ? 'Existe no OpenStreetMap, mas ainda não tem ficha pesquisada.' : '<b>Confirme antes de ir.</b> Este traçado vem do OpenStreetMap. Não verifiquei se a trilha está aberta, sinalizada ou permitida.'}</div>` : ''}${p.extra ? `<p>${esc(p.extra)}</p>` : ''}
  <div class="linha" id="bStatus"></div>${nums}<div class="carta" id="prev"></div>
  ${!praia && g ? `<div class="carta"><h3 style="margin-top:0">O caminho</h3><div class="linha"><button data-ponta="0">Ver ${nomesPontas(g)[0].toLowerCase()}</button><button data-ponta="1">Ver ${nomesPontas(g)[1].toLowerCase()}</button><button data-ponta="2">Ver tudo</button></div><div id="alt"></div><p class="leve">Traçado de ${num(g.km, 2)} km, só ida, medido no OpenStreetMap.${g.s === 0 ? ' O sentido não é informado na fonte.' : ''}</p></div>` : ''}
  <div class="linha"><a class="rota" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${alvo}">${praia ? 'Rota até a praia' : ini ? (g.s === 0 ? 'Rota até a ponta A' : 'Rota até o início') : 'Rota no Google Maps'}</a>${g ? `<a class="rota" style="background:none;color:inherit;border:1px solid var(--linha)" target="_blank" rel="noopener" href="https://www.google.com/maps/@${c.join(',')},1200m/data=!3m1!1e3">Ver satélite</a>` : ''}</div>
  ${campos.length ? `<h3>Detalhes</h3><dl>${campos.map(([r, v]) => `<dt>${r}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}${falta.length ? `<p class="leve"><b>A confirmar:</b> ${falta.join(', ')}.</p>` : ''}
  ${secaoVisita(p, m)}
  ${!g ? `<div class="nota-osm">${eu ? '<b>Local marcado por você.</b> O contorno ainda não foi confirmado.' : '<b>Sem local confirmado.</b> Por isso não aparece no mapa, e a previsão é da região. Quando estiver lá, toque no botão para marcar.'}</div><button data-pos>Estou aqui: ${eu ? 'corrigir' : 'marcar'} local</button>` : g.a ? '<p class="leve">Contorno aproximado: a divisão exata desta praia não está na fonte.</p>' : ''}
  <h3>Fontes</h3><ul class="fontes">${[...new Set([...p.f, ...(g ? ['OSM'] : [])])].map(x => `<li><a href="${FONTES[x][1]}" target="_blank" rel="noopener">${esc(FONTES[x][0])}</a></li>`).join('')}</ul>`;
  botoes(); pintarNotas(); pintarComentarios(); previsao(p); if (!praia && g) perfil(p);
}
function botoes() { const s = est.meus[est.aberta]?.status, b = $('#bStatus'); if (b) b.innerHTML = ['quero', 'fui'].map(k => `<button data-status="${k}" aria-pressed="${s === k}"><span class="selo ${k}">${SELO[k]}</span>${STATUS[k]}</button>`).join(''); }

// Sua experiência: notas que acompanham a visita e comentários que podem ser editados
const secaoVisita = (p, m) => `<section class="exp carta"><div class="exp-topo"><div><h3>Sua experiência</h3><p class="leve" id="expSub"></p></div><div id="media"></div></div>
  <div id="notas"></div>
  <div class="quandoFui"><label for="mData">Data da visita</label><input type="date" id="mData" max="${clima.diaLocal()}" value="${esc(m.data ?? '')}"></div>
  <h4>Comentários <span class="leve">só você vê</span></h4>
  <div class="compor"><textarea id="mCom" rows="2" maxlength="2000" aria-label="Novo comentário" placeholder="${p.tipo === 'praia' ? 'Como foi? Onde parou, como estava o mar, o que levar da próxima vez...' : 'Como foi? Estado da trilha, tempo que levou, o que levar da próxima vez...'}">${esc(rascunhos[p.id] ?? '')}</textarea><button class="cheio" data-postar>Postar</button></div>
  <div id="coments" aria-live="polite"></div></section>`;
function pintarNotas() {
  const id = est.aberta, el = $('#notas'); if (!el || arrastando) return; const m = media(id), foco = document.activeElement?.closest?.('.esc')?.dataset.crit;
  el.innerHTML = criterios(porId[id]).map(k => { const v = notaDe(id, k), [nome, pal] = NOTAS[k]; return `<div class="esc" data-crit="${k}" style="--v:${v}"><span id="r-${k}">${nome}</span><div class="trilho" role="slider" tabindex="0" aria-labelledby="r-${k}" aria-valuemin="0" aria-valuemax="5" aria-valuenow="${v}" aria-valuetext="${v ? pal[v - 1] : 'Sem nota'}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= v ? 'on' : ''}${i === v ? ' atual' : ''}"></i>`).join('')}</div><output>${v ? pal[v - 1] : ''}</output></div>`; }).join('');
  $('#media').innerHTML = m ? `<b>${num(m, 1)}</b><span>sua média</span>` : ''; $('#expSub').textContent = m ? 'Toque de novo no mesmo ponto para limpar.' : 'Da chegada à saída: deslize ou toque em um dos cinco pontos.';
  if (foco) $(`.esc[data-crit=${foco}] .trilho`)?.focus({ preventScroll: true });
}
let arrastando = null;
function mostrarNota(esc_, v) { const k = esc_.dataset.crit; esc_.style.setProperty('--v', v); esc_.querySelectorAll('i').forEach((x, i) => { x.className = (i < v ? 'on' : '') + (i === v - 1 ? ' atual' : ''); }); esc_.querySelector('output').textContent = v ? NOTAS[k][1][v - 1] : ''; }
function darNota(k, v) {
  const id = est.aberta, c = { notas: { [k]: v || null } }, novo = v && est.meus[id]?.status !== 'fui';
  if (novo) { c.status = 'fui'; if (!est.meus[id]?.data) c.data = clima.diaLocal(); }
  if (salvar(id, c)) { if (c.data) $('#mData').value = c.data; if (novo) avisar('Marquei como Já fui.'); botoes(); desenhar(); contar(); } pintarNotas();
}
const pontoEm = (t, x) => { const b = t.getBoundingClientRect(); return Math.max(1, Math.min(5, Math.round((x - b.left - 14) / (b.width - 28) * 4) + 1)); };
document.addEventListener('pointerdown', e => { const t = e.target.closest?.('.trilho'); if (!t || e.button) return; const el = t.parentElement, k = el.dataset.crit; arrastando = { t, el, k, antes: notaDe(est.aberta, k), v: pontoEm(t, e.clientX), x: e.clientX, mexeu: false }; t.setPointerCapture(e.pointerId); mostrarNota(el, arrastando.v); });
document.addEventListener('pointermove', e => { const d = arrastando; if (!d) return; if (Math.abs(e.clientX - d.x) > 6) d.mexeu = true; const v = pontoEm(d.t, e.clientX); if (v !== d.v) { d.v = v; mostrarNota(d.el, v); } });
document.addEventListener('pointerup', () => { const d = arrastando; if (!d) return; arrastando = null; darNota(d.k, !d.mexeu && d.v === d.antes ? 0 : d.v); });
document.addEventListener('pointercancel', () => { arrastando = null; pintarNotas(); });
document.addEventListener('keydown', e => { const t = e.target.closest?.('.trilho'); if (!t) return; const k = t.parentElement.dataset.crit, v = notaDe(est.aberta, k), n = { ArrowRight: v + 1, ArrowUp: v + 1, ArrowLeft: v - 1, ArrowDown: v - 1, Home: 1, End: 5, Delete: 0, Backspace: 0 }[e.key]; if (n == null) return; e.preventDefault(); darNota(k, Math.max(0, Math.min(5, n))); });
const rascunhos = {}; // texto digitado e ainda não postado, só enquanto o site está aberto
function guardarRascunho() { const t = $('#mCom'); if (t && est.aberta) rascunhos[est.aberta] = t.value; }
function comentarios(id) {
  const m = est.meus[id], l = Object.entries(m?.coment ?? {}).filter(([, c]) => c && typeof c.t === 'string').map(([cid, c]) => ({ cid, ...c }));
  if (m?.obs) l.push({ cid: 'obs', t: m.obs, em: null }); return l.sort((x, y) => (y.em ?? '').localeCompare(x.em ?? ''));
}
function pintarComentarios() {
  const el = $('#coments'); if (!el) return; const l = comentarios(est.aberta);
  el.innerHTML = l.length ? l.map(c => est.editando === c.cid ? `<article class="com"><textarea id="mEdit" rows="3" maxlength="2000" aria-label="Editar comentário">${esc(c.t)}</textarea><div class="acoes"><button data-cancelar>Cancelar</button><button class="cheio" data-salvar-com="${c.cid}">Salvar</button></div></article>` :
    `<article class="com"><p>${esc(c.t)}</p><footer><small>${c.em ? quando(c.em) : 'Observação antiga'}${c.ed ? ', editado' : ''}</small>${est.excluindo === c.cid ? `<span>Excluir?</span><button data-cancelar>Não</button><button class="perigo" data-excluir-sim="${c.cid}">Sim, excluir</button>` : `<button data-editar="${c.cid}">Editar</button><button data-excluir="${c.cid}">Excluir</button>`}</footer></article>`).join('') : '<p class="leve">Nenhum comentário ainda.</p>';
}
function gravarComentario(cid, texto) {
  const id = est.aberta, t = texto.trim(); if (!t) return avisar('Escreva algo antes de postar.');
  const antigo = est.meus[id]?.coment?.[cid], agora = new Date().toISOString();
  const c = cid === 'obs' ? { obs: t } : { coment: { [cid]: antigo ? { ...antigo, t, ed: agora } : { t, em: agora } } };
  if (!salvar(id, c)) return false; est.editando = null; pintarComentarios(); return true;
}
async function perfil(p) {
  const el = $('#alt'), g = GEO[p.id]; try {
    const { alt } = await clima.altitude(g.c[0]); if (est.aberta !== p.id || !el.isConnected) return;
    const a = Math.min(...alt), b = Math.max(...alt), x = i => 4 + i * 312 / (alt.length - 1), y = v => 74 - (v - a) * 62 / Math.max(20, b - a), l = alt.map((v, i) => `${x(i).toFixed(1)} ${y(v).toFixed(1)}`).join('L');
    el.innerHTML = `<svg class="graf" viewBox="0 0 320 94" style="cursor:auto" role="img" aria-label="Altitude de ${num(a)} a ${num(b)} metros"><path d="M${l}L316 78L4 78Z" fill="var(--trilha)" opacity=".18"/><path d="M${l}" fill="none" stroke="var(--trilha)" stroke-width="2.5" stroke-linejoin="round"/><text x="4" y="92">${nomesPontas(g)[0]}</text><text x="316" y="92" text-anchor="end">${nomesPontas(g)[1]}</text></svg><p>Altitude entre ${num(a)} e ${num(b)} m <span class="leve">(estimativa por satélite, imprecisa em trechos curtos)</span></p>`;
  } catch { /* sem perfil quando não há internet */ }
}

// Previsão hora a hora
const icone = (c, dia) => {
  const sol = dia ? '<circle cx="16" cy="16" r="6" fill="#e0a021"/><path d="M16 4v3M16 25v3M4 16h3M25 16h3M7.5 7.5l2 2M22.5 22.5l2 2M7.5 24.5l2-2M22.5 9.5l2-2" stroke="#e0a021" stroke-width="2" stroke-linecap="round"/>' : '<path d="M21 19A9 9 0 0 1 13 7a9 9 0 1 0 8 12Z" fill="#8f9ccb"/>', nuv = y => `<path d="M10 ${y}a5 5 0 0 1 .6-10 7 7 0 0 1 13 1.600a4.300 4.300 0 0 1-.6 8.400Z" fill="light-dark(#a9b4bb,#8b979f)"/>`, gota = '<path d="M12 24l-1.500 4M17 24l-1.500 4M22 24l-1.500 4" stroke="var(--praia)" stroke-width="2.200" stroke-linecap="round"/>';
  return `<svg viewBox="0 0 32 32" aria-hidden="true">${c == null ? '' : c <= 1 ? sol : c === 2 ? `<g transform="translate(-3 -4) scale(.85)">${sol}</g>` + nuv(25) : c <= 48 && c !== 45 && c !== 48 ? nuv(23) : c <= 48 ? nuv(20) + '<path d="M8 24h16M11 28h11" stroke="var(--cinza)" stroke-width="2" stroke-linecap="round"/>' : c < 95 ? nuv(21) + gota : nuv(20) + '<path d="M17 20l-4 6h4l-2 5" fill="none" stroke="#e0a021" stroke-width="2.200" stroke-linejoin="round"/>'}</svg>`;
};
const TEMPO = c => c == null ? '' : c === 0 ? 'Céu limpo' : c <= 2 ? 'Poucas nuvens' : c === 3 ? 'Nublado' : c <= 48 ? 'Neblina' : c <= 57 ? 'Garoa' : c <= 82 ? 'Chuva' : c < 95 ? 'Pancadas' : 'Trovoada';
async function previsao(p, forcar) {
  const el = $('#prev'); el.innerHTML = '<p>Buscando a previsão...</p>';
  try { const d = await clima.detalhe(...centro(p).map(x => +x.toFixed(3)), p.tipo === 'praia', forcar); if (est.aberta !== p.id || !el.isConnected) return; est.previsao = d; est.hora = est.dia ? 10 : clima.horaAgora(); pintarPrevisao(p); }
  catch (e) { console.warn(e); if (est.aberta === p.id) el.innerHTML = '<p>Não consegui buscar a previsão. Confira a internet.</p><button data-atualizar-ficha>Tentar de novo</button>'; }
}
function pintarPrevisao(p) {
  const d = est.previsao, dia = clima.diaLocal(est.dia), hs = clima.horas(d, dia), a = clima.avaliar(p, d, dia), j = clima.janela(p, hs, est.dia === 0);
  const nomes = i => i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : new Date(clima.diaLocal(i) + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
  const dias = [0, 1, 2, 3, 4, 5, 6].map(i => { const h = clima.horas(d, clima.diaLocal(i)); if (!h.length) return ''; const t = h.map(x => x.temp).filter(x => x != null), dd = h.filter(x => x.h >= 8 && x.h <= 18), av = clima.avaliar(p, d, clima.diaLocal(i)), pior = Math.max(...dd.map(x => x.cod ?? 0)); return `<button data-diap="${i}" aria-pressed="${i === est.dia}" aria-label="${nomes(i)}, ${av ? SINAL[av.sinal] : ''}">${nomes(i)}${icone(pior, 1)}<b>${num(Math.max(...t))}°</b><span>${num(Math.min(...t))}°</span><i class="${av?.sinal ?? ''}"></i></button>`; }).join('');
  const por = d.sol?.sunset?.find(s => s.startsWith(dia))?.slice(11, 16);
  const sn = a && p.tipo === 'praia' ? `<div class="nums"><div><b>${num(a.sens)}°</b><span>sensação na areia</span></div><div><b>${num(a.vento)} km/h</b><span>${a.lado}</span></div>${a.agua != null ? `<div><b>${num(a.agua)}°</b><span>água do mar</span></div>` : ''}</div>` : '';
  $('#prev').innerHTML = `<div class="dias">${dias}</div>${a && !(est.dia === 0 && clima.horaAgora() >= 18) ? `<p><b class="sinal ${a.sinal}">${SINAL[a.sinal]}${a.sinal === 'bom' ? ' para ir' : ''}</b> <span class="leve">${esc(a.porques.join(', '))}</span></p>` : ''}<p class="janela">${j ? `Melhor janela: ${j[0]}h às ${j[1]}h` : est.dia === 0 && clima.horaAgora() >= 16 ? 'O dia já está acabando.' : 'Sem uma janela boa neste dia.'}</p>${sn}
  <div class="agora" id="agora" aria-live="polite"></div><svg class="graf" id="graf" viewBox="0 0 320 128" role="img" aria-label="Temperatura e chance de chuva hora a hora"></svg><label class="leve" for="hora">Arraste para ver cada horário. Linha cheia: temperatura. Pontilhada: sensação.</label><input type="range" id="hora" min="0" max="23" step="1" value="${est.hora}">
  <p class="leve">${por ? `Pôr do sol às ${por}. ` : ''}Atualizado em ${quando(d.quando)}${d.offline ? ' (salvo, sem internet)' : ''}.${p.tipo === 'praia' ? ' No mar, vale a bandeira dos guarda-vidas.' : ''}</p><button data-atualizar-ficha>Atualizar</button>`;
  pintarHora(hs);
}
function pintarHora(hs = clima.horas(est.previsao, clima.diaLocal(est.dia))) {
  const h = hs.find(x => x.h === est.hora) ?? hs[0], g = $('#graf'); if (!h || !g) return;
  const x = i => 8 + i * 304 / 23, ts = hs.map(q => q.temp), ss = hs.map(q => clima.sensacao(porId[est.aberta], q)), a0 = Math.min(...ts), b0 = Math.max(...ts), a = Math.min(a0, ...ss), b = Math.max(b0, ...ss), y = t => 58 - (t - a) * 38 / Math.max(4, b - a), pMax = ts.indexOf(b0), pMin = ts.indexOf(a0), T = (i, dy) => `<text x="${Math.min(300, Math.max(14, x(hs[i].h)))}" y="${y(ts[i]) + dy}" text-anchor="middle">${num(ts[i])}°</text>`;
  g.innerHTML = hs.map(q => { const v = q.prob ?? 0, al = Math.max(1, v * 0.34); return `<rect x="${x(q.h) - 4.5}" y="${110 - al}" width="9" height="${al}" rx="2" fill="var(--praia)" opacity="${v >= 35 ? 1 : 0.35}"/>`; }).join('') + `<line x1="${x(h.h)}" x2="${x(h.h)}" y1="6" y2="110" stroke="var(--cinza)" stroke-width="1"/><path d="M${hs.map((q, i) => `${x(q.h)} ${y(ss[i])}`).join('L')}" fill="none" stroke="var(--cinza)" stroke-width="1.800" stroke-dasharray="1 4" stroke-linecap="round"/><path d="M${hs.map(q => `${x(q.h)} ${y(q.temp)}`).join('L')}" fill="none" stroke="var(--trilha)" stroke-width="2.5" stroke-linejoin="round"/>${T(pMax, -8)}${T(pMin, 16)}<circle cx="${x(h.h)}" cy="${y(h.temp)}" r="5" fill="var(--trilha)" stroke="var(--carta)" stroke-width="2"/>` + [0, 6, 12, 18, 23].map(i => `<text x="${x(i)}" y="125" text-anchor="${i === 0 ? 'start' : i === 23 ? 'end' : 'middle'}">${i}h</text>`).join('');
  $('#agora').innerHTML = `${icone(h.cod, h.dia)}<b>${num(h.temp)}°</b><span>${h.h}h. ${TEMPO(h.cod)}. Sensação ${num(clima.sensacao(porId[est.aberta], h))}°. Chuva ${num(h.prob)}%${h.mm ? `, ${num(h.mm, 1)} mm` : ''}<br>Vento ${num(h.vento)} km/h ${h.dir == null ? '' : 'de ' + clima.rumo(h.dir)}${h.onda != null ? `. Ondas ${num(h.onda, 1)} m, ${num(h.per)} s` : ''}${h.uv >= 1 ? `. UV ${num(h.uv)}` : ''}</span>`;
}

// Coluna da direita nas telas largas, quando nenhum lugar está aberto
async function inicio() {
  const el = $('#detalhe'); if (!tres() || est.aberta) return; const n = est.nInicio = (est.nInicio ?? 0) + 1, amanha = tarde() ? 1 : 0;
  const base = topo => `<h2>Floripa ${amanha ? 'amanhã' : 'hoje'}</h2>${topo}${est.user ? `<h3>Seu progresso</h3><div class="carta">${barra('praia', 'Praias visitadas')}${barra('trilha', 'Trilhas visitadas')}</div>${blocoUltimos(3)}` : '<div class="nota-osm">Entre com sua conta Google para marcar onde já foi, dar notas e comentar.</div>'}<p class="leve">Toque em uma praia ou trilha no mapa para abrir a ficha aqui.</p>`;
  if (!el.innerHTML || el.querySelector('.cab')) el.innerHTML = base('<p>Buscando a previsão...</p>');
  try {
    const todos = PONTOS.filter(p => !p.osm), [d, g] = await Promise.all([clima.detalhe(...CENTRO.Centro, false), clima.grade(todos.map(p => ({ id: p.id, c: centro(p) })))]); if (est.aberta || !tres() || n !== est.nInicio) return;
    const dia = clima.diaLocal(amanha), hs = clima.horas(d, dia).filter(h => h.h >= 8 && h.h <= 18), t = hs.map(h => h.temp), s = hs.map(h => h.sens), ch = Math.max(...hs.map(h => h.prob ?? 0)), v = hs.reduce((x, h) => x + (h.vento ?? 0), 0) / hs.length;
    const top = tipo => todos.filter(p => p.tipo === tipo && !escondido(p)).map(p => [p, clima.avaliar(p, g.por[p.id], dia)]).filter(x => x[1] && x[1].sinal !== 'evite').sort((x, y) => y[1].nota - x[1].nota || (y[1].sens ?? 0) - (x[1].sens ?? 0)).slice(0, 3).map(([p, x]) => item(p, tipo === 'praia' ? `Sensação ${num(x.sens)}°, ${x.lado}` : resumo(p), `<b class="sinal ${x.sinal}">${SINAL[x.sinal]}</b>`)).join('') || '<p class="leve">Nenhuma com nota boa neste dia.</p>';
    const y = el.scrollTop; el.innerHTML = base(`<div class="carta"><div class="agora">${icone(Math.max(...hs.map(h => h.cod ?? 0)), 1)}<b>${num(Math.max(...t))}°</b><span>Mínima de ${num(Math.min(...t))}° entre 8h e 18h. Sensação de até ${num(Math.max(...s))}°.<br>Chuva até ${num(ch)}%. Vento médio de ${num(v)} km/h.</span></div></div><h3>Praias em destaque</h3>${top('praia')}<h3>Trilhas em destaque</h3>${top('trilha')}`); el.scrollTop = y;
  } catch (e) { console.warn(e); if (!est.aberta && tres()) el.innerHTML = base('<p>Não consegui buscar a previsão. Confira a internet.</p>'); }
}

// Gravação
function podeSalvar() { if (!nuvem.configurada) { avisar('A nuvem ainda não foi configurada.'); return false; } if (!est.user) { avisar('Entre com sua conta Google para salvar.'); return false; } return true; }
const erroSalvar = e => { console.error(e); avisar('Não salvou na nuvem. Tente de novo.'); };
function salvar(id, c) { if (!podeSalvar()) return false; est.meus[id] = { ...est.meus[id], ...c, notas: { ...est.meus[id]?.notas, ...c.notas }, coment: { ...est.meus[id]?.coment, ...c.coment } }; nuvem.salvar(id, c).catch(erroSalvar); return true; }
function ver(v) {
  est.vista = v; if (v !== 'melhores') est.cores = null; est.zerar &&= v === 'dados'; for (const b of document.querySelectorAll('nav button')) b.toggleAttribute('aria-current', b.dataset.v === v);
  desenhar(); corpo.scrollTop = 0; ({ explorar, melhores: () => melhores(), comecar, dados })[v]();
}
function exportar() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'guia-floripa', versao: 2, exportado: new Date().toISOString(), pontos: est.meus }, null, 2)], { type: 'application/json' }));
  a.download = `guia-floripa-backup-${clima.diaLocal()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function importar(arq) {
  try {
    const j = JSON.parse(await arq.text()); if (j.app !== 'guia-floripa' || !j.pontos || typeof j.pontos !== 'object') throw 0;
    const ok = {}; for (const [id, d] of Object.entries(j.pontos)) {
      if (!porId[id] || !d || typeof d !== 'object') continue; const x = {};
      if (['quero', 'fui', ''].includes(d.status)) x.status = d.status; if (/^(\d{4}-\d\d-\d\d)?$/.test(d.data ?? 'x')) x.data = d.data; if (typeof d.obs === 'string') x.obs = d.obs.slice(0, 5000);
      x.coment = Object.fromEntries(Object.entries(d.coment ?? {}).filter(([k, c]) => /^[a-z0-9]{4,24}$/.test(k) && typeof c?.t === 'string' && !isNaN(Date.parse(c.em))).slice(0, 500).map(([k, c]) => [k, { t: c.t.slice(0, 2000), em: c.em, ...(c.ed && !isNaN(Date.parse(c.ed)) ? { ed: c.ed } : {}) }]));
      x.notas = Object.fromEntries(Object.keys(NOTAS).map(k => [k, d.notas?.[k]]).filter(([, n]) => Number.isInteger(n) && n >= 1 && n <= 5)); if (Number.isFinite(d.pos?.lat) && Number.isFinite(d.pos?.lon)) x.pos = { lat: d.pos.lat, lon: d.pos.lon }; ok[id] = x;
    }
    await nuvem.importar(ok); avisar(`${Object.keys(ok).length} lugares importados.`);
  } catch { avisar('Não consegui importar. Confira se é um backup deste guia.'); }
}
async function entrar() {
  if (!nuvem.configurada) return avisar('A nuvem ainda não foi configurada.');
  try { await nuvem.entrar(); } catch (e) { if (!/popup-closed|cancelled/.test(e.code ?? '')) avisar(/unauthorized-domain/.test(e.code) ? 'Este endereço não está nos domínios autorizados do Firebase.' : /popup-blocked/.test(e.code) ? 'O navegador bloqueou a janela de login. Libere pop-ups e tente de novo.' : 'O login não funcionou. Tente de novo.'); }
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset, id = est.aberta;
  if (b.id !== 'mais' && est.mais && !b.closest('#chips')) { est.mais = false; chips(); }
  if (b.id === 'mais') { est.mais = !est.mais; chips(); }
  else if (d.v) { if (!id && !largo() && nivel && est.vista === d.v) return altura(0); if (id && !tres()) { guardarRascunho(); est.vista = d.v; fechar(); } else ver(d.v); if (nivel === 0) altura(1); if (d.v === 'melhores') enquadrar(tudo()); }
  else if (b.id === 'abrir') altura(1); else if (b.id === 'dobrar') altura(nivel ? 0 : 1); else if (b.id === 'local') mapa.locate({ enableHighAccuracy: true, timeout: 15000 });
  else if (d.abrir) abrir(d.abrir); else if ('fechar' in d) fechar();
  else if ('esconder' in d) { lembrar(!est.esconder); if (est.esconder && est.status === 'fui') est.status = ''; chips(); desenhar(); if (livre()) ver(est.vista); if (est.esconder) avisar('Visitados escondidos. Suas marcações continuam salvas.'); }
  else if (d.chip) { est[d.chip] = est[d.chip] === d.val ? '' : d.val; if (d.val === 'fui' && est.status === 'fui') lembrar(false); chips(); desenhar(); if (livre()) ver('explorar'); }
  else if (d.m) { est[d.m] = d.m === 'diaM' ? +d.val : d.val; melhores(); } else if ('atualizar' in d) melhores(true);
  else if (d.diap) { est.dia = +d.diap; if (est.dia && (est.hora < 6 || est.hora > 18)) est.hora = 10; pintarPrevisao(porId[id]); } else if ('atualizarFicha' in d) previsao(porId[id], true);
  else if (d.ponta) { const c = GEO[id].c[0]; if (d.ponta === '2') enquadrar(limites(id)); else enquadrar(L.latLng(d.ponta === '0' ? c[0] : c.at(-1)).toBounds(350)); if (!largo() && nivel === 2) altura(1); }
  else if (d.status) { const s = est.meus[id]?.status === d.status ? '' : d.status, c = { status: s }; if (s === 'fui' && !est.meus[id]?.data) c.data = clima.diaLocal(); if (salvar(id, c)) { if (c.data) $('#mData').value = c.data; botoes(); desenhar(); contar(); } }
  else if ('postar' in d) { const t = $('#mCom'); if (gravarComentario(Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t.value)) { t.value = ''; rascunhos[id] = ''; avisar('Comentário postado.'); } }
  else if (d.editar) { est.editando = d.editar; est.excluindo = null; pintarComentarios(); $('#mEdit').focus(); } else if (d.salvarCom) gravarComentario(d.salvarCom, $('#mEdit').value);
  else if (d.excluir) { est.excluindo = d.excluir; est.editando = null; pintarComentarios(); } else if ('cancelar' in d) { est.excluindo = est.editando = null; pintarComentarios(); }
  else if (d.excluirSim) { if (salvar(id, d.excluirSim === 'obs' ? { obs: '' } : { coment: { [d.excluirSim]: null } })) { est.excluindo = null; pintarComentarios(); avisar('Comentário excluído.'); } }
  else if (b.id === 'conta') est.user ? (livre() ? ver('dados') : (est.vista = 'dados', fechar())) : entrar(); else if ('entrar' in d) entrar(); else if ('sair' in d) nuvem.sair();
  else if ('exportar' in d) exportar(); else if ('importar' in d) $('#arq').click();
  else if ('zerar' in d) { est.zerar = true; dados(); } else if ('zerarNao' in d) { est.zerar = false; dados(); }
  else if ('zerarSim' in d) { est.zerar = false; nuvem.apagar(Object.keys(est.meus)).then(() => avisar('Tudo apagado.')).catch(erroSalvar); }
  else if ('pos' in d) { if (podeSalvar()) navigator.geolocation?.getCurrentPosition(g => { if (salvar(id, { pos: { lat: +g.coords.latitude.toFixed(5), lon: +g.coords.longitude.toFixed(5) } })) { avisar('Local marcado no mapa.'); desenhar(); if (est.aberta === id) { ficha(porId[id]); enquadrar(limites(id)); } } }, () => avisar('Não consegui sua localização. Libere o acesso no navegador.'), { enableHighAccuracy: true, timeout: 15000 }); }
});
document.addEventListener('input', e => {
  const t = e.target; if (t.id === 'hora') { est.hora = +t.value; pintarHora(); }
  if (t.id === 'busca') { if (!livre()) fechar(); if (largo() ? !nivel : nivel !== 2) altura(largo() ? 1 : 2); est.vista === 'explorar' ? (desenhar(), explorar()) : ver('explorar'); }
});
document.addEventListener('change', e => {
  const t = e.target; if (t.id === 'mData') salvar(est.aberta, { data: t.value }); if (t.id === 'arq' && t.files[0]) importar(t.files[0]).finally(() => { t.value = ''; });
  if (t.id === 'fRegiao') { est.regiao = t.value; chips(); if (!livre()) fechar(); else if (est.vista === 'melhores') melhores(); else ver('explorar'); const v = visiveis().filter(p => GEO[p.id]); if (v.length) enquadrar(v.reduce((b, p) => b.extend(limites(p.id)), L.latLngBounds([]))); }
});
document.addEventListener('pointermove', e => { const g = e.target.closest?.('#graf'); if (!g || (e.pointerType === 'mouse' && !e.buttons)) return; const r = g.getBoundingClientRect(); est.hora = Math.max(0, Math.min(23, Math.round(((e.clientX - r.left) / r.width * 320 - 8) / 304 * 23))); $('#hora').value = est.hora; pintarHora(); });
document.addEventListener('mouseover', e => { if (!e.target.closest?.('#corpo,#detalhe')) return; const b = e.target.closest('[data-abrir]'); realce(b?.dataset.abrir ?? null); });
document.addEventListener('keydown', e => { if (e.key === 'Escape' && est.aberta) fechar(); });
addEventListener('hashchange', () => mostrar(location.hash.slice(1) || null)); addEventListener('popstate', () => { if (!location.hash && est.aberta) mostrar(null); });
altura(1); chips(); ver('explorar'); if (porId[location.hash.slice(1)]) mostrar(location.hash.slice(1)); else { inicio(); mapa.fitBounds(tudo(), folga()); }
let primeira = true;
nuvem.iniciar({
  aoUsuario: u => { est.user = u; primeira = true; $('#conta').textContent = u ? u.nome.split(' ')[0] : 'Entrar'; if (est.vista === 'dados' && livre()) dados(); },
  aoDados: (d, pendente) => {
    est.meus = d; est.pendente = pendente; desenhar(); contar();
    if (est.aberta) { if (primeira && est.user) $('#mData').value = d[est.aberta]?.data ?? ''; botoes(); pintarNotas(); if (!est.editando) pintarComentarios(); } else if (tres()) inicio();
    if (livre()) { if (est.vista === 'dados') dados(); else if (est.vista === 'explorar') explorar(); } primeira = false;
  },
  aoErro: e => { console.error(e); avisar('Sem acesso aos seus dados. Confira as regras do Firestore.'); },
}).catch(e => { console.error(e); avisar('Não consegui carregar a nuvem. Confira a internet.'); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
