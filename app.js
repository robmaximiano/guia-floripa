import { PONTOS, FONTES, COMECAR, PET_PADRAO, PESQUISA } from './dados.js';
import { GEO, DIVISAS, TOM2 } from './geo.js';
import { FOTOS } from './fotos.js';
import * as nuvem from './nuvem.js';
import * as clima from './clima.js';
const $ = s => document.querySelector(s), corpo = $('#corpo'), porId = Object.fromEntries(PONTOS.map(p => [p.id, p]));
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
// Da chegada à saída. Em todos, mais à direita é melhor, por isso a média faz sentido.
// Acesso é chegar até lá. Percurso é o esforço da trilha. Mar é a força da água, do perigoso ao calmo.
const NOTAS = {
  acesso: ['Acesso', ['Muito difícil', 'Difícil', 'Razoável', 'Fácil', 'Muito fácil']],
  percurso: ['Percurso', ['Exaustivo', 'Puxado', 'Moderado', 'Leve', 'Passeio']],
  paisagem: ['Paisagem', ['Sem graça', 'Simples', 'Bonita', 'Linda', 'Incrível']],
  mar: ['Mar', ['Perigoso', 'Forte', 'Agitado', 'Tranquilo', 'Muito calmo']],
  lotacao: ['Lotação', ['Lotada', 'Cheia', 'Meio cheia', 'Com espaço', 'Quase vazia']],
  custo: ['Custo-benefício', ['Não vale', 'Saiu caro', 'Justo', 'Compensou', 'Valeu muito']],
};
const MOVIMENTO = ['Movimento', ['Com fila', 'Muita gente', 'Alguma gente', 'Pouca gente', 'Quase vazia']];
const textoNota = (p, k) => k === 'lotacao' && p.tipo === 'trilha' ? MOVIMENTO : NOTAS[k];
const criterios = p => p.tipo === 'praia' ? ['acesso', 'paisagem', 'mar', 'lotacao', 'custo'] : ['acesso', 'percurso', 'paisagem', 'lotacao', 'custo'];
const notaDe = (id, k) => { const v = est.meus[id]?.notas?.[k]; return v >= 1 && v <= 5 ? v : 0; };
const media = id => { const v = criterios(porId[id]).map(k => notaDe(id, k)).filter(Boolean); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
const SINAL = clima.NIVEIS, STATUS = { quero: 'Quero ir', fui: 'Já fui' };
const SELO = { fui: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 12.500l4 4 8-9" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>', quero: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5l2.100 4.600 5 .6-3.700 3.400 1 4.900-4.400-2.500-4.400 2.500 1-4.900L4.900 10.200l5-.6Z" fill="currentColor"/></svg>' };
const CENTRO = { Norte: [-27.45, -48.45], Centro: [-27.59, -48.52], Leste: [-27.58, -48.44], Sul: [-27.74, -48.52], Continente: [-27.6, -48.59] };
const est = { vista: 'explorar', aberta: null, user: null, meus: {}, tipo: '', status: '', regiao: '', dia: 0, hora: 10, plano: 'completo', tipoM: 'praia', roteiros: {}, tipoR: 'misto', cores: null, zerar: false, previsao: null };
const num = (x, c = 0) => x == null || !isFinite(x) ? 'sem dado' : x.toLocaleString('pt-BR', { maximumFractionDigits: c, minimumFractionDigits: c });
const tres = () => innerWidth >= 1440, livre = () => !est.aberta || tres(), normal = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), largo = () => innerWidth >= 860;
const tarde = () => clima.horaAgora() >= 17; const diaPadrao = () => tarde() ? 1 : 0; est.dia = diaPadrao(); // no fim do dia, já mostra amanhã. O dia escolhido vale para o site todo
const nomeDia = i => i === 0 ? 'hoje' : i === 1 ? 'amanhã' : new Date(clima.diaLocal(i) + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit' });
const curtoDia = i => i === 0 ? 'Hoje' : i === 1 ? 'Amanhã' : new Date(clima.diaLocal(i) + 'T12:00').toLocaleDateString('pt-BR', { weekday: 'short' }).replace('.', '');
const DIAS = [0, 1, 2, 3, 4, 5, 6], CERTEZA = i => i < 3 ? '' : i < 5 ? 'Ainda pode mudar um pouco.' : 'Tendência: confira de novo mais perto do dia.';
const haTempo = d => { const m = Math.round((Date.now() - d.quando) / 6e4), t = m < 2 ? 'agora' : m < 60 ? `há ${m} min` : m < 1440 ? `há ${Math.round(m / 60)}h` : `em ${quando(d.quando)}`; return `Previsão atualizada ${t}${d.offline ? ', salva, sem internet' : ''}.`; };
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
for (const [n, z] of [['caminho', 450], ['eu', 620]]) Object.assign(mapa.createPane(n).style, { zIndex: z, pointerEvents: 'none' }); // caminho andado e posição sempre por cima do traçado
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
addEventListener('resize', () => { const f = [largo(), tres()].join(); if (f === formato) return altura(nivel); formato = f; document.body.classList.toggle('tres', tres()); largo() ? lupa.addTo(mapa) : lupa.remove(); altura(1); guardarRascunho(); $('#detalhe').innerHTML = ''; corpo.innerHTML = ''; est.comp = null; if (livre()) ver(est.vista); if (est.aberta) ficha(porId[est.aberta]); else inicio(); });
let eu = null; // posição da pessoa, só quando ela toca no botão
mapa.on('locationfound', e => { est.eu = e.latlng; eu?.remove(); eu = L.layerGroup([L.circle(e.latlng, { radius: Math.min(e.accuracy, 500), weight: 0, pane: 'eu', fillColor: '#2f6fde', fillOpacity: 0.15, interactive: false }), L.circleMarker(e.latlng, { radius: 8, weight: 3, color: '#fff', pane: 'eu', fillColor: '#2f6fde', fillOpacity: 1, interactive: false })]).addTo(mapa); enquadrar(e.latlng.toBounds(1500)); }).on('locationerror', () => avisar('Não consegui sua localização. Libere o acesso no navegador.'));

// Listas
function mini(p) {
  const g = GEO[p.id], cls = `mini ${p.tipo} ${est.meus[p.id]?.status ?? ''}`; if (!g) return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="9" fill="none" stroke="currentColor" stroke-width="2.5" stroke-dasharray="3 4"/></svg>`;
  const b = limites(p.id), k = Math.cos(27.6 * Math.PI / 180), w = (b.getEast() - b.getWest()) * k, h = b.getNorth() - b.getSouth(), s = 28 / Math.max(w, h, 1e-6);
  const d = g.c.map(c => 'M' + c.filter((_, i) => c.length < 60 || i % Math.ceil(c.length / 60) === 0 || i === c.length - 1).map(([a, o]) => `${(16 + ((o - b.getWest()) * k - w / 2) * s).toFixed(1)} ${(16 + (b.getNorth() - a - h / 2) * s).toFixed(1)}`).join('L')).join('');
  return `<svg class="${cls}" viewBox="0 0 32 32" aria-hidden="true"><path d="${d}" fill="${g.k === 'p' ? 'currentColor' : 'none'}" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
}
const dist = p => p.dist ?? (GEO[p.id]?.km ? `${num(GEO[p.id].km, GEO[p.id].km < 1 ? 2 : 1)} km` : null);
const resumo = p => [p.regiao, p.fechada ? 'fechada' : p.tipo === 'trilha' ? [p.dif, dist(p), p.dur?.toLowerCase()].filter(Boolean).join(', ') : p.mar ?? p.perfil?.join(', '), p.osm ? 'sem ficha, confirme antes' : '', GEO[p.id] ? '' : 'sem local confirmado'].filter(Boolean).join(' · ');
const longe = p => est.eu ? mapa.distance(est.eu, centro(p)) / 1000 : null;
const item = (p, sub, fim) => `<button class="item${est.aberta === p.id ? ' sel' : ''}" data-abrir="${p.id}">${mini(p)}<span><strong>${esc(p.nome)}</strong><small>${esc(sub ?? (est.eu && GEO[p.id] ? `a ${num(longe(p), longe(p) < 10 ? 1 : 0)} km · ` : '') + resumo(p))}</small></span>${fim ?? etiqueta(p.id)}</button>`;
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
  if (est.eu) for (const l of [dentro, fora]) l.sort((p, q) => longe(p) - longe(q));
  const sec = (t, l) => l.length ? `<h3>${t} (${l.length})</h3>${l.map(p => item(p)).join('')}` : '';
  corpo.innerHTML = (ocultos ? `<div class="nota-osm">${ocultos === 1 ? '1 lugar visitado escondido' : `${ocultos} lugares visitados escondidos`}. <button data-esconder>Mostrar</button></div>` : '') + (v.length ? '' : '<p>Nada encontrado. Tire algum filtro.</p>') + (est.eu ? '<p class="leve">Do mais perto para o mais longe de você, em linha reta.</p>' : '') + sec('Nesta área do mapa', dentro) + sec('Fora da área', fora) + sec('Sem local confirmado no mapa', sem); corpo.scrollTop = y;
}
const AVISO = '<p class="leve">A classificação é uma estimativa automática. No mar, vale a bandeira dos guarda-vidas. Previsão: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. Água: <a href="https://balneabilidade.ima.sc.gov.br/" target="_blank" rel="noopener">IMA</a>.</p>';
const sinal = s => `<b class="sinal ${s}">${SINAL[s]}</b>`, FEITO = { completo: 'para um dia completo', mar: 'para entrar no mar', areia: 'para ficar na areia' };
// Faixa com os sete dias, igual em Melhores, na ficha e na coluna da direita
const temRoteiro = i => !!est.roteiros[clima.diaLocal(i)]?.itens.length;
const faixa = (l, attr) => `<div class="dias" role="group" aria-label="Escolher o dia">${l.map(x => `<button data-${attr}="${x.i}" class="${temRoteiro(x.i) ? 'planejado' : ''}" aria-pressed="${x.i === est.dia}" aria-label="${nomeDia(x.i)}, máxima ${num(x.max)}°, ${x.s ? SINAL[x.s] : ''}${temRoteiro(x.i) ? ', com roteiro' : ''}">${curtoDia(x.i)}<small>${clima.diaLocal(x.i).slice(8)}/${clima.diaLocal(x.i).slice(5, 7)}</small>${icone(x.cod, 1)}<b>${num(x.max)}°</b><span>${num(x.min)}°</span><i class="${x.s ?? ''}"></i></button>`).join('')}</div>`;
const verDia = (sel, rolou) => { const f = $(sel + ' .dias'), b = f?.querySelector('[aria-pressed=true]'); if (!f) return; f.scrollLeft = rolou; if (b && (b.offsetLeft < f.scrollLeft + f.offsetLeft - 4 || b.offsetLeft + b.offsetWidth > f.scrollLeft + f.offsetLeft + f.clientWidth)) f.scrollLeft = b.offsetLeft - f.offsetLeft - f.clientWidth / 2 + b.offsetWidth / 2; };
const resumoDia = (d, i, s) => { const h = clima.horas(d, clima.diaLocal(i)).filter(x => x.temp != null); if (!h.length) return null; const t = h.map(x => x.temp), dd = h.filter(x => x.h >= 8 && x.h <= 18); return { i, s, max: Math.max(...t), min: Math.min(...t), cod: Math.max(...dd.map(x => x.cod ?? 0)) }; };
const comFicha = PONTOS.filter(p => !p.osm), buscarGrade = () => clima.grade(PONTOS.map(p => ({ id: p.id, c: centro(p) })));
const notasDoDia = (g, tipo, i) => comFicha.filter(p => p.tipo === tipo && !escondido(p) && (!est.regiao || p.regiao === est.regiao)).map(p => [p, clima.avaliar(p, g.por[p.id], clima.diaLocal(i), est.plano)]).filter(x => x[1]).sort((x, y) => y[1].nota - x[1].nota || x[0].nome.localeCompare(y[0].nome));
const semana = (g, tipo) => DIAS.map(i => { const l = notasDoDia(g, tipo, i).slice(0, 5), n = l.length ? l.reduce((s, x) => s + x[1].nota, 0) / l.length : 0; return { ...resumoDia(g.por['t-pocao'], i, clima.nivelDe(n)), n }; }).filter(x => x.max != null);
const frase = a => Object.entries(a.partes).sort(([x], [y]) => (x === 'ceu') - (y === 'ceu')).map(([k, x]) => k === 'ceu' ? maiuscula(x.texto) : `${{ areia: 'areia', mar: 'mar', chao: 'chão', calor: 'clima' }[k]} ${x.texto}`).map(maiuscula).join('. ').replace('Mar água', 'Água').replace('Mar lagoa', 'Lagoa').replace('Mar sem dado', 'Sem dado') + '.';
const planos = cores => `<div class="linha seg${cores ? ' comCor' : ''}" role="group" aria-label="O que você quer fazer">${Object.entries(clima.PLANOS).map(([k, t]) => `<button data-plano="${k}" aria-pressed="${est.plano === k}"${cores ? ` aria-label="${t}: ${SINAL[cores[k]]}"` : ''}>${cores ? `<i class="${cores[k]}"></i>` : ''}${t}</button>`).join('')}</div>`;
async function melhores(quieto) {
  const praia = est.tipoM === 'praia', tipo = (v, t) => `<button data-m="${v}" aria-pressed="${est.tipoM === v}">${t}</button>`;
  const topo = f => `<h2>Melhores para ${nomeDia(est.dia)}</h2><div class="linha seg">${tipo('praia', 'Praias') + tipo('trilha', 'Trilhas')}</div>${f}${praia ? planos() : ''}`;
  if (!quieto && !corpo.querySelector('[data-diam]')) corpo.innerHTML = topo('') + '<p>Buscando a previsão...</p>';
  try {
    const g = await buscarGrade(); if (est.vista !== 'melhores' || !livre()) return;
    if (quieto && est.pintada === g && !est.erro) { const t = $('#idade'); if (t) t.textContent = haTempo(g); return; }
    est.pintada = g; est.erro = false; const l = notasDoDia(g, est.tipoM, est.dia), dias = semana(g, est.tipoM), topDia = dias.reduce((x, y) => y.n > x.n + 3 ? y : x), hoje = dias.find(x => x.i === est.dia);
    est.cores = Object.fromEntries(l.map(([p, a]) => [p.id, a.sinal])); desenhar();
    const fresco = praia && l.length && l.map(x => x[1].sens).sort((x, y) => x - y)[l.length >> 1] < 24, y = corpo.scrollTop, rolou = $('#corpo .dias')?.scrollLeft ?? 0;
    const grupo = s => { const v = l.filter(x => x[1].sinal === s); return v.length ? `<h3 class="grupo">${sinal(s)}<span>${v.length} ${v.length === 1 ? (praia ? 'praia' : 'trilha') : (praia ? 'praias' : 'trilhas')}</span></h3>${v.map(([p, a]) => { const j = clima.janela(p, clima.horas(g.por[p.id], clima.diaLocal(est.dia)), est.dia === 0); const vale = j && !['fraca', 'evite'].includes(s) && (j[1] < 17 || j[0] > Math.max(9, est.dia ? 0 : clima.horaAgora())), hora = !vale ? '' : `Vá ${j[1] >= 17 ? `a partir das ${j[0]}h` : j[0] <= 8 ? `até as ${j[1]}h` : `entre ${j[0]}h e ${j[1]}h`}. `; return item(p, a.fechada ? 'Trilha fechada.' : hora + frase(a), etiqueta(p.id)); }).join('')}` : ''; };
    corpo.innerHTML = topo(faixa(dias, 'diam')) + (topDia && hoje && topDia.i !== est.dia && topDia.n - hoje.n >= 6 ? `<button class="dica" data-diam="${topDia.i}"><b>Melhor dia da semana: ${nomeDia(topDia.i)}</b><span>Ver esse dia</span></button>` : '') + `<p class="leve">${CERTEZA(est.dia)} <span id="idade">${haTempo(g)}</span> O mapa usa as mesmas cores.</p>` +
      (fresco ? '<div class="nota-osm"><b>Dia mais fresco.</b> As praias abrigadas do vento, onde a sensação na areia é melhor, sobem na lista.</div>' : '') + Object.keys(SINAL).map(grupo).join('') + AVISO;
    corpo.scrollTop = y; verDia('#corpo', rolou);
  } catch (e) { console.warn(e); if (est.vista === 'melhores' && livre() && !(quieto && est.pintada)) { est.erro = true; corpo.innerHTML = topo('') + '<p>Não consegui buscar a previsão. Tento de novo sozinho quando a internet voltar.</p><button data-atualizar>Tentar agora</button>'; } }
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
    `<p class="leve">${esc(est.user.email ?? est.user.nome)}. <span id="sinc">${est.pendente ? 'Salvando...' : 'Tudo salvo na nuvem.'}</span></p>${diario()}<h3>Backup</h3><div class="linha"><button data-exportar>Exportar arquivo</button><button data-importar>Importar arquivo</button></div><input type="file" id="arq" accept="application/json,.json" hidden><p class="leve">Importar substitui os lugares que estiverem no arquivo e mantém os outros.</p><h3>Apagar tudo</h3>${est.zerar ? '<div class="alerta"><p>Isso apaga marcações, notas, comentários e roteiros em todos os aparelhos. Não dá para desfazer.</p><div class="linha"><button class="perigo" data-zerar-sim>Apagar mesmo</button><button data-zerar-nao>Cancelar</button></div></div>' : '<button class="perigo" data-zerar>Apagar todas as minhas anotações</button>'}<h3>Conta</h3><p class="leve">Cada pessoa vê só as próprias marcações. O administrador do site consegue ver, no painel do Firebase, os e-mails de quem entrou e o que foi salvo.</p><button data-sair>Sair</button>`) +
    `<h3>Sobre as informações</h3><p class="leve">Fichas pesquisadas em ${PESQUISA}. Contornos e traçados: © colaboradores do OpenStreetMap, licença ODbL. São colaborativos e podem ter erro: não use como única orientação em trilha. Fotos: Wikimedia Commons, com autor e licença em cada uma.</p>`;
}

// Ficha
function abrir(id) { if (est.aberta === id) return; guardarRascunho(); if (location.hash.slice(1) === id) mostrar(id); else location.hash = id; }
function fechar() { guardarRascunho(); if (location.hash) history.pushState(null, '', location.pathname + location.search); mostrar(null); }
function mostrar(id) {
  guardarRascunho();
  if (id && !porId[id]) id = null; est.aberta = id; est.comp = est.previsao = null; const p = id && porId[id]; marcarPontas(p);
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
  ${galeria(p)}${p.fechada ? `<div class="alerta"><b>Trilha fechada.</b> ${esc(p.fechada)}</div>` : ''}${p.osm ? `<div class="nota-osm">${praia ? 'Existe no OpenStreetMap, mas ainda não tem ficha pesquisada.' : '<b>Confirme antes de ir.</b> Este traçado vem do OpenStreetMap. Não verifiquei se a trilha está aberta, sinalizada ou permitida.'}</div>` : ''}${p.extra ? `<p>${esc(p.extra)}</p>` : ''}
  <div class="linha" id="bStatus"></div>${nums}<div class="carta" id="prev"></div>${cuidados(p)}
  ${!praia && g ? `<div class="carta"><h3 style="margin-top:0">O caminho</h3><div class="linha"><button data-ponta="0">Ver ${nomesPontas(g)[0].toLowerCase()}</button><button data-ponta="1">Ver ${nomesPontas(g)[1].toLowerCase()}</button><button data-ponta="2">Ver tudo</button></div>${p.fechada ? '' : '<button class="cheio largo" data-acompanhar>Acompanhar na trilha</button>'}<div id="alt"></div><p class="leve">Traçado de ${num(g.km, 2)} km, só ida, medido no OpenStreetMap.${g.s === 0 ? ' O sentido não é informado na fonte.' : ''}</p></div>` : ''}
  <div class="linha"><a class="rota" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${alvo}">${praia ? 'Rota até a praia' : ini ? (g.s === 0 ? 'Rota até a ponta A' : 'Rota até o início') : 'Rota no Google Maps'}</a>${g ? `<a class="rota" style="background:none;color:inherit;border:1px solid var(--linha)" target="_blank" rel="noopener" href="https://www.google.com/maps/@${c.join(',')},1200m/data=!3m1!1e3">Ver satélite</a>` : ''}<button data-comparar>Comparar</button><button data-compartilhar>${praia ? 'Compartilhar' : 'Avisar alguém que vou'}</button></div>
  ${campos.length ? `<h3>Detalhes</h3><dl>${campos.map(([r, v]) => `<dt>${r}</dt><dd>${esc(v)}</dd>`).join('')}</dl>` : ''}${falta.length ? `<p class="leve"><b>A confirmar:</b> ${falta.join(', ')}.</p>` : ''}
  ${secaoVisita(p, m)}
  ${!g ? `<div class="nota-osm">${eu ? '<b>Local marcado por você.</b> O contorno ainda não foi confirmado.' : '<b>Sem local confirmado.</b> Por isso não aparece no mapa, e a previsão é da região. Quando estiver lá, toque no botão para marcar.'}</div><button data-pos>Estou aqui: ${eu ? 'corrigir' : 'marcar'} local</button>` : g.a ? '<p class="leve">Contorno aproximado: a divisão exata desta praia não está na fonte.</p>' : ''}
  <h3>Fontes</h3><ul class="fontes">${[...new Set([...p.f, ...(g ? ['OSM'] : [])])].map(x => `<li><a href="${FONTES[x][1]}" target="_blank" rel="noopener">${esc(FONTES[x][0])}</a></li>`).join('')}</ul>`;
  botoes(); pintarNotas(); pintarComentarios(); previsao(p); if (!praia && g) perfil(p);
}
// Fotos: miniatura na ficha, inteira ao tocar. Crédito sempre visível, como as licenças pedem
const LICENCA = { cc0: ['CC0', 'https://creativecommons.org/publicdomain/zero/1.0/deed.pt-br'], pd: ['domínio público', ''] };
const licenca = c => LICENCA[c] ?? ['CC ' + c.toUpperCase().replace('/', ' '), `https://creativecommons.org/licenses/${c}/deed.pt-br`];
const fotoUrl = ([arq, , , inteira], w) => inteira ? `https://upload.wikimedia.org/wikipedia/commons/${arq}` : `https://thumb.wikimedia.org/wikipedia/commons/thumb/${arq}/${w}px-${arq.slice(5)}`;
const credito = f => { const [n, u] = licenca(f[2]); return `Foto: <a href="https://commons.wikimedia.org/wiki/File:${esc(f[0].slice(5))}" target="_blank" rel="noopener">${esc(f[1])}</a>, ${u ? `<a href="${u}" target="_blank" rel="noopener">${n}</a>` : n}`; };
const SETA = d => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d < 0 ? 'M14.500 5.500 8 12l6.500 6.500' : 'M9.500 5.500 16 12l-6.500 6.500'}" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
const galeria = p => { const l = FOTOS[p.id]; return l ? `<section class="galeria" aria-label="Fotos"><div class="fotos${l.length === 1 ? ' uma' : ''}" tabindex="-1">${l.map((f, i) => `<figure><button data-foto="${i}" aria-label="Ampliar foto ${i + 1} de ${l.length}"><img src="${fotoUrl(f, 500)}" srcset="${f[3] ? '' : `${fotoUrl(f, 500)} 500w, ${fotoUrl(f, 960)} 960w`}" sizes="440px" alt="${esc(p.nome)}, foto ${i + 1}" decoding="async"></button><figcaption>${credito(f)}</figcaption></figure>`).join('')}</div>${l.length > 1 ? `<button class="seta ant" data-rolar="-1" aria-label="Foto anterior">${SETA(-1)}</button><button class="seta prox" data-rolar="1" aria-label="Próxima foto">${SETA(1)}</button>` : ''}</section>` : ''; };
function ampliar(id, i) {
  const l = FOTOS[id], t = $('#tela'), n = (i + l.length) % l.length, f = l[n]; t.dataset.id = id; t.dataset.i = n;
  t.innerHTML = `<img src="${fotoUrl(f, 960)}" alt="${esc(porId[id].nome)}, foto ${n + 1}"><p>${esc(porId[id].nome)}. ${credito(f)}</p><button class="fecha" data-fecha-tela aria-label="Fechar foto"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6 6 18" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg></button>${l.length > 1 ? `<button class="seta ant" data-vira="-1" aria-label="Foto anterior">${SETA(-1)}</button><button class="seta prox" data-vira="1" aria-label="Próxima foto">${SETA(1)}</button>` : ''}`;
  if (!t.open) t.showModal();
}
// Foto que não carregar (sem internet, por exemplo) some, em vez de deixar um buraco
document.addEventListener('error', e => { const f = e.target.closest?.('.fotos figure'); if (!f) return; const g = f.closest('.galeria'), resto = g.querySelectorAll('figure').length - 1; f.remove(); if (!resto) g.remove(); else if (resto === 1) { g.querySelector('.fotos').classList.add('uma'); g.querySelectorAll('.seta').forEach(b => b.remove()); } }, true);
const cuidados = p => p.tipo === 'trilha' ? `<details class="cuidado"><summary>Antes de sair para a trilha</summary><ul><li>Avise alguém para onde vai e a que horas volta. O botão "Avisar alguém que vou" já monta a mensagem.</li><li>Planeje voltar bem antes do pôr do sol e desista se vier trovoada ou chuva forte.</li><li>Abra a ficha ainda com internet: o traçado fica salvo no aparelho. O mapa de fundo só aparece onde você já navegou.</li><li>Emergência: Bombeiros, <a href="tel:193">193</a>.</li></ul></details>`
  : /^lagoa-(conceicao|peri)/.test(p.id) ? '' : `<details class="cuidado"><summary>Antes de entrar no mar</summary><ul class="bandeiras"><li><i style="background:#2f8f4e"></i><b>Verde</b> risco baixo</li><li><i style="background:#e6b422"></i><b>Amarela</b> risco médio</li><li><i style="background:#c8372d"></i><b>Vermelha</b> risco alto, não entre</li><li><i style="background:#9a7bc8"></i><b>Lilás</b> tem água-viva</li><li><i style="background:#222"></i><b>Preta</b> posto sem guarda-vidas</li></ul><p><b>Corrente puxou?</b> Fique calmo, não nade contra ela. Nade paralelo à praia, flutue se cansar e acene pedindo ajuda.</p><p>O app CBMSC Cidadão mostra os postos e a bandeira de cada praia. Emergência: <a href="tel:193">193</a>.</p><p class="leve">Fonte: Corpo de Bombeiros de SC, via <a href="https://www.nsctotal.com.br/?p=7062583" target="_blank" rel="noopener">NSC Total</a> e <a href="https://www.nsctotal.com.br/?p=7010432" target="_blank" rel="noopener">orientações para o verão</a>.</p></details>`;
async function compartilhar(p) {
  const c = GEO[p.id] ? (p.tipo === 'trilha' && !GEO[p.id].eu ? GEO[p.id].c[0][0] : meio(p.id)) : null, onde = c ? `https://www.google.com/maps/search/?api=1&query=${c.map(x => x.toFixed(5)).join(',')}` : '', link = location.origin + location.pathname + '#' + p.id;
  const text = p.tipo === 'trilha' ? `Vou fazer a trilha ${p.nome}, em Florianópolis, ${nomeDia(est.dia)}.${onde ? ` Ponto de partida: ${onde}` : ''}\nAviso quando voltar. Se eu demorar e não responder, ligue 193 (Bombeiros).` : `${p.nome}, em Florianópolis.${onde ? ` Local: ${onde}` : ''}\nFicha e previsão: ${link}`;
  mandar(text);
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
  el.innerHTML = criterios(porId[id]).map(k => { const v = notaDe(id, k), [nome, pal] = textoNota(porId[id], k); return `<div class="esc" data-crit="${k}" style="--v:${v}"><span id="r-${k}">${nome}</span><div class="trilho" role="slider" tabindex="0" aria-labelledby="r-${k}" aria-valuemin="0" aria-valuemax="5" aria-valuenow="${v}" aria-valuetext="${v ? pal[v - 1] : 'Sem nota'}">${[1, 2, 3, 4, 5].map(i => `<i class="${i <= v ? 'on' : ''}${i === v ? ' atual' : ''}"></i>`).join('')}</div><output>${v ? pal[v - 1] : ''}</output></div>`; }).join('');
  $('#media').innerHTML = m ? `<b>${num(m, 1)}</b><span>sua média</span>` : ''; $('#expSub').textContent = m ? 'Toque de novo no mesmo ponto para limpar.' : 'Da chegada à saída: deslize ou toque em um dos cinco pontos.';
  if (foco) $(`.esc[data-crit=${foco}] .trilho`)?.focus({ preventScroll: true });
}
let arrastando = null;
function mostrarNota(esc_, v) { const k = esc_.dataset.crit; esc_.style.setProperty('--v', v); esc_.querySelectorAll('i').forEach((x, i) => { x.className = (i < v ? 'on' : '') + (i === v - 1 ? ' atual' : ''); }); esc_.querySelector('output').textContent = v ? textoNota(porId[est.aberta], k)[1][v - 1] : ''; }
function darNota(k, v) {
  const id = est.aberta, c = { notas: { [k]: v || null } }, novo = v && est.meus[id]?.status !== 'fui';
  if (novo) { c.status = 'fui'; if (!est.meus[id]?.data) c.data = clima.diaLocal(); }
  if (salvar(id, c)) { if (c.data && $('#mData')) $('#mData').value = c.data; if (novo) avisar('Marquei como Já fui.'); botoes(); desenhar(); contar(); } pintarNotas();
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
async function previsao(p, quieto) {
  const el = $('#prev'); if (!quieto) el.innerHTML = '<p>Buscando a previsão...</p>';
  try {
    const d = await clima.detalhe(...centro(p).map(x => +x.toFixed(3)), p.tipo === 'praia'); if (est.aberta !== p.id || !el.isConnected) return;
    if (quieto && est.previsao === d) { const t = $('#idadeF'); if (t) t.textContent = haTempo(d); return; }
    const antes = est.previsao; est.previsao = d; if (!antes) est.hora = est.dia ? 10 : clima.horaAgora(); pintarPrevisao(p);
  } catch (e) { console.warn(e); if (est.aberta === p.id && !est.previsao) el.innerHTML = '<p>Não consegui buscar a previsão. Tento de novo sozinho quando a internet voltar.</p><button data-atualizar-ficha>Tentar agora</button>'; }
}
function pintarPrevisao(p) {
  const d = est.previsao, dia = clima.diaLocal(est.dia), hs = clima.horas(d, dia), praia = p.tipo === 'praia', nota = (i, pl = est.plano) => clima.avaliar(p, d, clima.diaLocal(i), pl), a = nota(est.dia), j = clima.janela(p, hs, est.dia === 0), rolou = $('#prev .dias')?.scrollLeft ?? 0;
  const l = DIAS.map(i => { const v = nota(i); return { ...resumoDia(d, i, v?.sinal), n: v?.nota ?? 0 }; }).filter(x => x.max != null), top = l.reduce((x, y) => y.n > x.n + 3 ? y : x), acabou = est.dia === 0 && clima.horaAgora() >= 18;
  const por = d.sol?.sunset?.find(s => s.startsWith(dia))?.slice(11, 16), extra = { ceu: `chuva até ${num(a?.prob)}%${a?.uv >= 8 ? ', sol muito forte, use protetor' : ''}`, areia: `sensação de ${num(a?.sens)}°, vento de ${num(a?.vento)} km/h`, mar: [a?.onda != null && p.exposta ? `ondas de até ${num(a.onda, 1)} m` : '', a?.agua != null ? `água a ${num(a.agua)}°` : ''].filter(Boolean).join(', '), calor: `sensação de até ${num(a?.sens)}°` };
  const veredito = p.fechada ? '<p class="veredito"><b class="sinal evite">Fechada</b></p>' : a && !acabou ? `${praia ? planos(Object.fromEntries(Object.keys(clima.PLANOS).map(k => [k, nota(est.dia, k).sinal]))) : ''}<p class="veredito">${sinal(a.sinal)}<span>${praia ? FEITO[est.plano] : 'para fazer a trilha'}</span></p>
    <p class="janela">${j ? (j[0] <= 8 && j[1] >= 18 ? 'O tempo fica parecido o dia todo.' : `Melhor horário: ${j[0]}h às ${j[1]}h`) : est.dia === 0 && clima.horaAgora() >= 16 ? 'O dia já está acabando.' : 'Sem um horário bom neste dia.'}</p>
    <div class="partes">${Object.entries(a.partes).map(([k, x]) => `<div><i class="${x.sinal}"></i><b>${{ ceu: 'Céu', areia: 'Areia', mar: 'Mar', chao: 'Chão', calor: 'Clima' }[k]}</b><span>${maiuscula(x.texto)}${extra[k] ? `<small>${maiuscula(extra[k])}</small>` : ''}</span></div>`).join('')}</div>` : '<p class="janela">O dia já acabou. Escolha outro dia.</p>';
  $('#prev').innerHTML = `${faixa(l, 'diap')}${veredito}${!p.fechada && top && top.i !== est.dia && top.n - (acabou ? 0 : a?.nota ?? 0) >= 8 ? `<button class="dica" data-diap="${top.i}"><b>Melhor dia aqui: ${nomeDia(top.i)}</b><span>Ver esse dia</span></button>` : ''}
  ${p.fechada ? '' : `<button class="largo" data-adicionar>${noRoteiro(p.id) ? 'Já está no roteiro de' : 'Adicionar ao roteiro de'} ${nomeDia(est.dia)}</button>`}
  <h4>Hora a hora</h4><div class="agora" id="agora" aria-live="polite"></div><svg class="graf" id="graf" viewBox="0 0 320 128" role="img" aria-label="Temperatura e chance de chuva hora a hora"></svg><label class="leve" for="hora">Arraste para ver cada horário. Linha cheia: temperatura. Pontilhada: sensação.</label><input type="range" id="hora" min="0" max="23" step="1" value="${est.hora}">
  <p class="leve">${por ? `Pôr do sol às ${por}. ` : ''}${CERTEZA(est.dia)} <span id="idadeF">${haTempo(d)}</span>${praia ? ' No mar, vale a bandeira dos guarda-vidas.' : ''}</p>`;
  verDia('#prev', rolou); pintarHora(hs);
}
// Renova a previsão sozinha: a cada 5 minutos confere a idade, e também quando a pessoa volta ao site ou a internet volta.
let diaAberto = clima.diaLocal();
function renovar() {
  if (document.hidden) return; const agora = clima.diaLocal();
  if (agora !== diaAberto) { est.dia = Math.max(est.dia - Math.round((Date.parse(agora) - Date.parse(diaAberto)) / 864e5), 0); diaAberto = agora; est.pintada = est.previsao = null; } // virou o dia: mantém a data escolhida
  if (est.aberta && $('#prev') && document.activeElement?.id !== 'hora') previsao(porId[est.aberta], true);
  if (est.comp) comparar(true); if (est.vista === 'melhores' && livre()) melhores(true); if (est.vista === 'roteiro' && livre() && !est.editaR) roteiro(true); if (tres() && !est.aberta) inicio();
}
// O dia e o objetivo valem para tudo que estiver na tela
function repintar() {
  if (est.comp) comparar(); else if (est.aberta) { if (est.previsao) pintarPrevisao(porId[est.aberta]); } else inicio();
  if (livre()) { if (est.vista === 'melhores') melhores(); else if (est.vista === 'roteiro') { est.editaR = false; roteiro(); } }
}
setInterval(renovar, 5 * 60e3); document.addEventListener('visibilitychange', renovar); addEventListener('online', renovar);
function pintarHora(hs = clima.horas(est.previsao, clima.diaLocal(est.dia))) {
  const h = hs.find(x => x.h === est.hora) ?? hs[0], g = $('#graf'); if (!h || !g) return;
  const x = i => 8 + i * 304 / 23, ts = hs.map(q => q.temp), ss = hs.map(q => clima.sensacao(porId[est.aberta], q)), a0 = Math.min(...ts), b0 = Math.max(...ts), a = Math.min(a0, ...ss), b = Math.max(b0, ...ss), y = t => 58 - (t - a) * 38 / Math.max(4, b - a), pMax = ts.indexOf(b0), pMin = ts.indexOf(a0), T = (i, dy) => `<text x="${Math.min(300, Math.max(14, x(hs[i].h)))}" y="${y(ts[i]) + dy}" text-anchor="middle">${num(ts[i])}°</text>`;
  g.innerHTML = hs.map(q => { const v = q.prob ?? 0, al = Math.max(1, v * 0.34); return `<rect x="${x(q.h) - 4.5}" y="${110 - al}" width="9" height="${al}" rx="2" fill="var(--praia)" opacity="${v >= 35 ? 1 : 0.35}"/>`; }).join('') + `<line x1="${x(h.h)}" x2="${x(h.h)}" y1="6" y2="110" stroke="var(--cinza)" stroke-width="1"/><path d="M${hs.map((q, i) => `${x(q.h)} ${y(ss[i])}`).join('L')}" fill="none" stroke="var(--cinza)" stroke-width="1.800" stroke-dasharray="1 4" stroke-linecap="round"/><path d="M${hs.map(q => `${x(q.h)} ${y(q.temp)}`).join('L')}" fill="none" stroke="var(--trilha)" stroke-width="2.5" stroke-linejoin="round"/>${T(pMax, -8)}${T(pMin, 16)}<circle cx="${x(h.h)}" cy="${y(h.temp)}" r="5" fill="var(--trilha)" stroke="var(--carta)" stroke-width="2"/>` + [0, 6, 12, 18, 23].map(i => `<text x="${x(i)}" y="125" text-anchor="${i === 0 ? 'start' : i === 23 ? 'end' : 'middle'}">${i}h</text>`).join('');
  $('#agora').innerHTML = `${icone(h.cod, h.dia)}<b>${num(h.temp)}°</b><span>${h.h}h. ${TEMPO(h.cod)}. Sensação ${num(clima.sensacao(porId[est.aberta], h))}°. Chuva ${num(h.prob)}%${h.mm ? `, ${num(h.mm, 1)} mm` : ''}<br>Vento ${num(h.vento)} km/h ${h.dir == null ? '' : 'de ' + clima.rumo(h.dir)}${h.onda != null ? `. Ondas ${num(h.onda, 1)} m, ${num(h.per)} s` : ''}${h.uv >= 1 ? `. UV ${num(h.uv)}` : ''}</span>`;
}

// Coluna da direita nas telas largas, quando nenhum lugar está aberto
async function inicio() {
  const el = $('#detalhe'); if (!tres() || est.aberta) return; const n = est.nInicio = (est.nInicio ?? 0) + 1;
  const base = topo => `<h2>Floripa${est.dia < 2 ? ' ' : ', '}${nomeDia(est.dia)}</h2>${topo}${est.user ? `<h3>Seu progresso</h3><div class="carta">${barra('praia', 'Praias visitadas')}${barra('trilha', 'Trilhas visitadas')}</div>${blocoUltimos(3)}` : '<div class="nota-osm">Entre com sua conta Google para marcar onde já foi, dar notas e comentar.</div>'}<p class="leve">Toque em uma praia ou trilha no mapa para abrir a ficha aqui.</p>`;
  if (!el.innerHTML || el.querySelector('.cab')) el.innerHTML = base('<p>Buscando a previsão...</p>');
  try {
    const [d, g] = await Promise.all([clima.detalhe(...CENTRO.Centro, false), buscarGrade()]); if (est.aberta || !tres() || n !== est.nInicio) return;
    const hs = clima.horas(d, clima.diaLocal(est.dia)).filter(h => h.h >= 8 && h.h <= 18), t = hs.map(h => h.temp), s = hs.map(h => h.sens), ch = Math.max(...hs.map(h => h.prob ?? 0)), v = hs.reduce((x, h) => x + (h.vento ?? 0), 0) / hs.length;
    const top = tipo => notasDoDia(g, tipo, est.dia).filter(x => x[1].nota >= 50).slice(0, 3).map(([p, x]) => item(p, tipo === 'praia' ? frase(x) : resumo(p), sinal(x.sinal))).join('') || '<p class="leve">Nenhuma com nota boa neste dia.</p>';
    const y = el.scrollTop; el.innerHTML = base(`${faixa(semana(g, 'praia'), 'diam')}<div class="carta"><div class="agora">${icone(Math.max(...hs.map(h => h.cod ?? 0)), 1)}<b>${num(Math.max(...t))}°</b><span>Mínima de ${num(Math.min(...t))}° entre 8h e 18h. Sensação de até ${num(Math.max(...s))}°.<br>Chuva até ${num(ch)}%. Vento médio de ${num(v)} km/h.</span></div></div><h3>Praias em destaque</h3>${top('praia')}<h3>Trilhas em destaque</h3>${top('trilha')}<p class="leve">${CERTEZA(est.dia)} ${haTempo(g)}</p>`); el.scrollTop = y;
  } catch (e) { console.warn(e); if (!est.aberta && tres() && !el.querySelector('.dias')) el.innerHTML = base('<p>Não consegui buscar a previsão. Tento de novo sozinho quando a internet voltar.</p>'); }
}

// Roteiro do dia: paradas em ordem, com horário calculado pela duração de cada uma
const rota = L.layerGroup().addTo(mapa), doDia = () => clima.diaLocal(est.dia), roteiroDe = () => est.roteiros[doDia()] ?? null, noRoteiro = id => !!roteiroDe()?.itens.some(x => x.id === id);
const hm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`, emMin = t => +t.slice(0, 2) * 60 + +t.slice(3, 5), duracao = m => m < 60 ? `${m} min` : `${Math.floor(m / 60)}h${m % 60 ? String(m % 60).padStart(2, '0') : ''}`;
const FORA_DE_MAO = ['galheta', 'gravata', 'ilha-campeche', 'lagoinha-leste', 'saquinho', 'naufragados', 'prainha-barra']; // só a pé ou de barco: não entram na sugestão automática
const travessia = p => /^Travessia/.test(p.modo ?? '');
// Tempo da trilha: ida e volta conta duas vezes a duração da fonte. Sem duração, estima por 2,5 km/h.
function tempoTrilha(p) {
  const m = /(\d+)h(\d+)?|(\d+) min/.exec(p.dur ?? ''), ida = m ? (m[3] ? +m[3] : +m[1] * 60 + +(m[2] ?? 0)) : GEO[p.id]?.km ? GEO[p.id].km / 2.5 * 60 : 60, total = travessia(p) ? ida : ida * 2 + (ida >= 40 ? 45 : 15);
  return { min: Math.min(600, Math.max(30, Math.ceil(total / 15) * 15)), estimado: !m };
}
// Trilha: chega-se pelo início e, na travessia, sai-se pelo fim
const chegada = p => p.tipo === 'trilha' && GEO[p.id] && !GEO[p.id].eu ? GEO[p.id].c[0][0] : centro(p), saida = p => p.tipo === 'trilha' && travessia(p) && GEO[p.id] && !GEO[p.id].eu ? GEO[p.id].c[0].at(-1) : chegada(p);
const kmEntre = (p, q) => mapa.distance(saida(p), chegada(q)) / 1000, deslocar = km => km < 0.4 ? 0 : Math.max(10, Math.ceil(km * 1.6 / 30 * 60 / 5) * 5);
// Coloca hora em cada parada e confere chuva, luz do dia e classificação
function conferir(r, g, sol) {
  let t = emMin(r.ini), ant = null; const fim = sol ? emMin(sol) : null, dia = doDia();
  return r.itens.map(x => {
    const p = porId[x.id], km = p && ant ? kmEntre(ant, p) : null, vai = km == null ? 0 : deslocar(km); t += vai; const a = t, b = t += x.min, av = []; if (p) ant = p;
    if (p) {
      const v = g && clima.avaliar(p, g.por[p.id], dia, est.plano), hs = g ? clima.horas(g.por[p.id], dia).filter(h => h.h >= Math.floor(a / 60) && h.h * 60 < b) : [];
      if (p.fechada) av.push('Trilha fechada.'); else if (hs.some(h => h.cod >= 95)) av.push('Risco de trovoada neste horário.'); else if (hs.some(h => h.prob >= 50 || h.mm >= 0.5)) av.push('Pode chover neste horário.');
      if (fim && (p.tipo === 'trilha' ? b > fim - 30 : a > fim)) av.push(p.tipo === 'trilha' ? `Termina perto ou depois do pôr do sol (${sol}).` : `Começa depois do pôr do sol (${sol}).`);
      if (p.tipo === 'trilha') { if (p.osm) av.push('Sem ficha: confirme se está aberta.'); if (travessia(p)) av.push('Termina em outro ponto: combine a volta.'); if (tempoTrilha(p).estimado) av.push('Duração estimada pela distância, não confirmada.'); }
      return { ...x, p, a, b, km, vai, av, sinal: v?.sinal };
    }
    return { ...x, a, b, av };
  });
}
// Sugestões: junta lugares bem classificados e próximos, preferindo Quero ir e o que ainda não foi visitado
function sugestoes(g) {
  const dia = doDia(), hoje = est.dia === 0 ? clima.horaAgora() : 0, vale = p => !FORA_DE_MAO.includes(p.id) && !p.fechada && GEO[p.id] && !escondido(p) && (!est.regiao || p.regiao === est.regiao);
  const nota = p => { const v = clima.avaliar(p, g.por[p.id], dia, est.plano), s = est.meus[p.id]?.status; return v && v.nota >= 50 ? v.nota + (s === 'quero' ? 15 : s === 'fui' ? -12 : 0) + (COMECAR.some(([id]) => id === p.id) ? 6 : 0) : null; };
  const lista = f => comFicha.filter(p => vale(p) && f(p)).map(p => [p, nota(p)]).filter(x => x[1] != null), praias = lista(p => p.tipo === 'praia');
  const ini = Math.max(8 * 60 + 30, hoje ? (hoje + 1) * 60 : 0), so = praias.sort((x, y) => y[1] - x[1]).map(([p]) => ({ ini: hm(ini), itens: [{ id: p.id, min: 180 }] }));
  if (hoje >= 14) return so.slice(0, 8);
  const pares = est.tipoR === 'misto' ? lista(p => p.tipo === 'trilha' && p.dur && p.dif && !travessia(p)).flatMap(([t, n]) => praias.map(([p, m]) => [t, p, n * 0.7 + m - kmEntre(t, p) * 1.6])) : praias.flatMap(([p, m], i) => praias.slice(i + 1).map(([q, n]) => { const km = kmEntre(p, q); return [p, q, km < 1.2 || km > 16 ? -1 : m + n - km * 1.2]; })).filter(x => x[2] > 0);
  const usados = {}, bons = []; for (const x of pares.sort((x, y) => y[2] - x[2])) { if ((usados[x[1].id] ?? 0) >= 1 || (usados[x[0].id] ?? 0) >= 3) continue; usados[x[1].id] = 1; usados[x[0].id] = (usados[x[0].id] ?? 0) + 1; bons.push(x); if (bons.length === 8) break; }
  const montar = (x, y) => { const m = p => p.tipo === 'trilha' ? tempoTrilha(p).min : est.tipoR === 'misto' ? 180 : 150, it = [{ id: x.id, min: m(x) }]; const chega = ini + m(x); if (chega >= 11 * 60 && chega <= 14 * 60 + 30) it.push({ t: 'Almoço', min: 60 }); it.push({ id: y.id, min: m(y) }); if (it.length === 2 && chega < 11 * 60) it.push({ t: 'Almoço', min: 60 }); return { ini: hm(ini), itens: it }; };
  const ruins = r => conferir(r, g, null).filter(x => x.av.some(t => /chover|trovoada/.test(t))).length;
  return bons.length ? bons.map(([x, y]) => { const r = montar(x, y), s = montar(y, x); return ruins(s) < ruins(r) ? s : r; }) : so.slice(0, 8);
}
function guardarRoteiro(r) {
  const k = doDia(); if (!r || !r.itens.length) { delete est.roteiros[k]; if (est.user) nuvem.apagarRoteiro(k).catch(erroSalvar); return; }
  est.roteiros[k] = est.user ? r : { ...r, solto: true }; if (est.user) nuvem.salvarRoteiro(k, r).catch(erroSalvar);
}
function mudarRoteiro(fn) { const r = structuredClone(roteiroDe() ?? { ini: '08:30', itens: [] }); delete r.auto; delete r.solto; fn(r); guardarRoteiro(r); roteiro(true, true); }
function adicionar(id) {
  if (noRoteiro(id)) { guardarRascunho(); est.vista = 'roteiro'; return tres() ? ver('roteiro') : fechar(); }
  const r = structuredClone(roteiroDe() ?? { ini: '08:30', itens: [] }), p = porId[id]; if (r.itens.length >= 12) return avisar('O roteiro já tem 12 paradas.'); delete r.auto; delete r.solto;
  r.itens.push({ id, min: p.tipo === 'trilha' ? tempoTrilha(p).min : 180 }); guardarRoteiro(r); if (est.previsao) pintarPrevisao(p); if (est.vista === 'roteiro' && livre()) roteiro(true, true);
  avisar(est.user ? `Adicionado ao roteiro de ${nomeDia(est.dia)}.` : 'Adicionado. Entre com sua conta Google para não perder.');
}
const rotaGoogle = l => { const c = l.map(x => chegada(x.p).map(v => v.toFixed(5)).join(',')); return `https://www.google.com/maps/dir/?api=1&destination=${c.at(-1)}${c.length > 1 ? `&waypoints=${c.slice(0, -1).join('%7C')}` : ''}`; };
function acaoRoteiro(k, n) {
  if (k === 'montar' || k === 'outra') { est.nSug = k === 'outra' ? (est.nSug ?? 0) + 1 : 0; return montarSugestao(); }
  if (k === 'editar') { est.editaR = !est.editaR; return roteiro(true, true); }
  if (k === 'limpar') { if (!est.limpaR) { est.limpaR = true; return roteiro(true, true); } est.limpaR = est.editaR = false; guardarRoteiro(null); return roteiro(true, true); }
  if (k === 'sobe' || k === 'desce') return mudarRoteiro(r => { const m = n + (k === 'sobe' ? -1 : 1); if (r.itens[m]) [r.itens[n], r.itens[m]] = [r.itens[m], r.itens[n]]; });
  if (k === 'tira') return mudarRoteiro(r => { r.itens.splice(n, 1); });
  if (k === 'parada') { const t = $('#rParada').value.trim(); if (!t) return avisar('Escreva o nome da parada.'); if ((roteiroDe()?.itens.length ?? 0) >= 12) return avisar('O roteiro já tem 12 paradas.'); return mudarRoteiro(r => { r.itens.push({ t: t.slice(0, 60), min: 60 }); }); }
  if (k === 'tipo') { est.tipoR = est.tipoR === 'misto' ? 'praias' : 'misto'; est.nSug = 0; return roteiroDe()?.auto ? montarSugestao() : roteiro(true, true); }
  if (k === 'feito') { if (!podeSalvar()) return; const l = roteiroDe().itens.filter(x => x.id); for (const x of l) salvar(x.id, { status: 'fui', data: doDia() }); desenhar(); contar(); roteiro(true, true); return avisar('Marcados como Já fui. Abra cada um para dar sua nota.'); }
  if (k === 'enviar') return enviarRoteiro();
}
async function montarSugestao() {
  try { const l = sugestoes(await buscarGrade()); if (!l.length) return avisar('Nenhum lugar com previsão boa neste dia. Tente outro dia.'); guardarRoteiro({ ...l[est.nSug % l.length], auto: true }); est.enquadraR = true; corpo.scrollTop = 0; roteiro(true, true); }
  catch (e) { console.warn(e); avisar('Preciso da previsão para sugerir. Confira a internet.'); }
}
async function enviarRoteiro() {
  const l = conferir(roteiroDe(), null, null), text = `Roteiro em Florianópolis, ${nomeDia(est.dia)}${est.dia < 2 ? ` (${doDia().split('-').reverse().slice(0, 2).join('/')})` : ''}:\n${l.map(x => `${hm(x.a)} ${x.p ? x.p.nome : x.t} (${duracao(x.min)})`).join('\n')}${l.some(x => x.p) ? `\nRota: ${rotaGoogle(l.filter(x => x.p))}` : ''}`;
  mandar(text);
}
async function mandar(text) { try { if (navigator.share) await navigator.share({ text }); else { await navigator.clipboard.writeText(text); avisar('Mensagem copiada. É só colar na conversa.'); } } catch (e) { if (e.name !== 'AbortError') avisar('Não consegui compartilhar neste navegador.'); } }
async function roteiro(quieto, forcar) {
  const r0 = roteiroDe(), seg = `<div class="linha seg" role="group" aria-label="Tipo de sugestão">${[['misto', 'Praia e trilha'], ['praias', 'Duas praias']].map(([k, t]) => `<button ${est.tipoR === k ? '' : 'data-rot="tipo"'} aria-pressed="${est.tipoR === k}">${t}</button>`).join('')}</div>`;
  let g = null, sol = null, dias = []; if (!quieto) { corpo.innerHTML = `<h2>Roteiro de ${nomeDia(est.dia)}</h2><p>Buscando a previsão...</p>`; est.enquadraR = true; }
  try { const [x, d] = await Promise.all([buscarGrade(), clima.detalhe(...CENTRO.Centro, false)]); g = x; sol = d.sol?.sunset?.find(s => s.startsWith(doDia()))?.slice(11, 16); dias = semana(g, 'praia'); } catch (e) { console.warn(e); }
  if (est.vista !== 'roteiro' || !livre()) return; const r = roteiroDe(); if (quieto && !forcar && est.pintadaR === g) return; est.pintadaR = g;
  const y = quieto ? corpo.scrollTop : 0, rolou = $('#corpo .dias')?.scrollLeft ?? 0, l = r ? conferir(r, g, sol) : [], lug = l.filter(x => x.p), ed = est.editaR, opc = m => [...new Set([30, 45, 60, 90, 120, 150, 180, 240, 300, 360, m])].sort((x, y) => x - y).map(v => `<option value="${v}" ${v === m ? 'selected' : ''}>${duracao(v)}</option>`).join('');
  const passados = Object.keys(est.roteiros).filter(k => k < clima.diaLocal()).sort().reverse().slice(0, 5);
  corpo.innerHTML = `<h2>Roteiro de ${nomeDia(est.dia)}</h2>${dias.length ? faixa(dias, 'diam') : '<div class="nota-osm">Sem previsão agora. O roteiro continua aqui.</div>'}` + (!l.length ? `${seg}<div class="carta vazio"><p>Escolho lugares próximos, com boa previsão para ${est.dia < 2 ? nomeDia(est.dia) : 'este dia'}, e já coloco os horários.</p><button class="cheio largo" data-rot="montar">Montar para mim</button><p class="leve">Ou abra uma praia ou trilha e toque em "Adicionar ao roteiro".</p></div>` :
    `${r.auto ? seg : ''}${!est.user ? '<div class="nota-osm">Ainda não está salvo. Entre com sua conta Google para não perder. <button data-entrar>Entrar</button></div>' : ''}${ed ? `<div class="campoHora"><label for="rIni">Chegar na primeira parada às</label><input type="time" id="rIni" value="${r.ini}"></div>` : ''}
    <ol class="tempo">${l.map((x, i) => `${x.vai ? `<li class="vai">Reservei ${x.vai} min para ir, são ${num(x.km, 1)} km em linha reta</li>` : ''}<li><time>${hm(x.a)}</time><div><div class="topoR">${x.p ? `<button data-abrir="${x.id}"><strong>${esc(x.p.nome)}</strong></button>${x.sinal ? sinal(x.sinal) : ''}` : `<strong>${esc(x.t)}</strong>`}</div><small>${duracao(x.min)}, até ${hm(x.b)}${x.p?.tipo === 'trilha' && !travessia(x.p) ? ', ida e volta com pausa' : ''}</small>${x.av.map(t => `<p class="atento">${t}</p>`).join('')}
      ${ed ? `<div class="mexe"><select data-dur="${i}" aria-label="Duração">${opc(x.min)}</select><button data-rot="sobe" data-n="${i}" aria-label="Subir" ${i ? '' : 'disabled'}>↑</button><button data-rot="desce" data-n="${i}" aria-label="Descer" ${i < l.length - 1 ? '' : 'disabled'}>↓</button><button data-rot="tira" data-n="${i}" aria-label="Tirar">Tirar</button></div>` : ''}</div></li>`).join('')}</ol>
    ${ed ? '<div class="novaParada"><input id="rParada" maxlength="60" placeholder="Outra parada, ex.: almoço" aria-label="Outra parada"><button data-rot="parada">Incluir</button></div>' : ''}
    <div class="linha">${lug.length ? `<a class="rota" target="_blank" rel="noopener" href="${rotaGoogle(lug)}">Abrir rota no Google Maps</a>` : ''}<button data-rot="editar" ${ed ? 'class="cheio"' : ''}>${ed ? 'Concluir' : 'Editar'}</button>${r.auto && !ed ? '<button data-rot="outra">Outra sugestão</button>' : ''}<button data-rot="enviar">Compartilhar</button>${est.dia === 0 && lug.length ? '<button data-rot="feito">Marcar tudo como Já fui</button>' : ''}<button class="perigo" data-rot="limpar">${est.limpaR ? 'Apagar mesmo?' : 'Apagar'}</button></div>
    <p class="leve">${sol ? `Pôr do sol às ${sol}. ` : ''}Os deslocamentos são estimativa minha. O tempo real de trânsito aparece na rota. ${CERTEZA(est.dia)}</p>`) +
    (passados.length ? `<h3>Roteiros passados</h3>${passados.map(k => `<p class="leve"><b>${k.split('-').reverse().slice(0, 2).join('/')}</b> ${esc(est.roteiros[k].itens.map(x => x.id ? porId[x.id].nome : x.t).join(', '))}</p>`).join('')}` : '');
  est.limpaR &&= !!quieto; verDia('#corpo', rolou); corpo.scrollTop = y; desenharRota(lug);
}
function desenharRota(l) {
  rota.clearLayers(); if (est.vista !== 'roteiro' || !l.length) return; const c = l.map(x => chegada(x.p));
  if (c.length > 1) L.polyline(c, { color: cor('tinta'), weight: 2, dashArray: '2 7', opacity: 0.7, interactive: false }).addTo(rota);
  c.forEach((ll, i) => L.marker(ll, { keyboard: false, zIndexOffset: 900, title: l[i].p.nome, icon: L.divIcon({ className: 'numero', html: String(i + 1), iconSize: [28, 28] }) }).on('click', () => abrir(l[i].id)).addTo(rota));
  if (est.enquadraR && !est.aberta) { est.enquadraR = false; enquadrar(L.latLngBounds(c).pad(0.35)); }
}
function limparRoteiros(o) {
  const ok = {}; for (const [k, r] of Object.entries(o)) {
    if (!/^\d{4}-\d\d-\d\d$/.test(k) || !Array.isArray(r?.itens)) continue;
    const itens = r.itens.slice(0, 12).filter(x => x && Number.isInteger(x.min) && x.min >= 10 && x.min <= 720 && (Object.hasOwn(porId, x.id ?? '') || typeof x.t === 'string')).map(x => x.id ? { id: x.id, min: x.min } : { t: x.t.slice(0, 60), min: x.min });
    if (itens.length) ok[k] = { ini: /^([01]\d|2[0-3]):[0-5]\d$/.test(r.ini) ? r.ini : '08:30', itens, ...(r.auto === true ? { auto: true } : {}) };
  } return ok;
}

// Comparar dois lugares do mesmo tipo, no mesmo dia e com o mesmo objetivo
async function comparar(quieto) {
  const el = tres() ? $('#detalhe') : corpo, a = porId[est.comp.a], praia = a.tipo === 'praia', de = est.comp;
  if (!quieto && !el.querySelector('.compara')) el.innerHTML = '<p>Buscando a previsão...</p>'; let g; try { g = await buscarGrade(); } catch (e) { console.warn(e); }
  if (est.comp !== de || est.aberta !== a.id) return; if (quieto && de.g === g) return; de.g = g;
  const av = (p, pl = est.plano) => g ? clima.avaliar(p, g.por[p.id], doDia(), pl) : null;
  if (!de.b) de.b = (comFicha.filter(p => p.tipo === a.tipo && p.id !== a.id && !p.fechada && (GEO[p.id] || !praia)).map(p => [p, (av(p)?.nota ?? 0) - kmEntre(a, p) * 0.8]).sort((x, y) => y[1] - x[1])[0][0]).id;
  const b = porId[de.b], par = [a, b], vs = par.map(p => av(p)), jan = par.map(p => { const j = g && clima.janela(p, clima.horas(g.por[p.id], doDia()), est.dia === 0); return j ? `${j[0]}h às ${j[1]}h` : null; });
  const linha = (t, f) => { const v = par.map(f); return v.some(Boolean) ? `<tr><th scope="row" colspan="2">${t}</th></tr><tr>${v.map(x => `<td>${x || '<span class="leve">sem informação</span>'}</td>`).join('')}</tr>` : ''; }, parte = (t, k) => linha(t, (p, i) => vs[i]?.partes[k] ? `<i class="${vs[i].partes[k].sinal}"></i>${maiuscula(vs[i].partes[k].texto)}` : null), txt = (t, k) => linha(t, p => p[k] && esc(p[k]));
  const dif = vs[0] && vs[1] ? vs[0].nota - vs[1].nota : 0, m = dif >= 0 ? 0 : 1, razao = vs[0] && vs[1] ? Object.keys(vs[0].partes).map(k => [k, vs[1 - m].partes[k].tira - vs[m].partes[k].tira]).sort((x, y) => y[1] - x[1])[0] : null;
  const final = !vs[0] || !vs[1] ? 'Sem previsão agora.' : Math.abs(dif) < 6 ? '<b>Empate na previsão.</b> Decida pelo acesso e pelo perfil.' : `<b>${esc(par[m].nome)}</b> leva vantagem${razao[1] > 4 ? `, principalmente ${{ ceu: 'pelo céu', areia: 'pela areia', mar: 'pelo mar', chao: 'pelo estado do chão', calor: 'pela temperatura' }[razao[0]]}` : ''}.`;
  const y = el.scrollTop, dias = g ? DIAS.map(i => resumoDia(g.por[a.id], i, null)).filter(Boolean) : [];
  el.innerHTML = `<div class="cab"><button data-voltar-ficha aria-label="Voltar para a ficha"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14.500 5.500 8 12l6.500 6.500" fill="none" stroke="currentColor" stroke-width="2.200" stroke-linecap="round" stroke-linejoin="round"/></svg></button><div><h2>Comparar</h2><p class="leve">${maiuscula(nomeDia(est.dia))}</p></div></div>
  ${dias.length ? faixa(dias, 'diam') : ''}${praia ? planos() : ''}<div class="nota-osm">${final}</div>
  <table class="compara"><thead><tr><th scope="col">${esc(a.nome)}</th><th scope="col"><select id="compB" aria-label="Comparar com">${PONTOS.filter(p => p.tipo === a.tipo && p.id !== a.id).sort((x, y) => x.nome.localeCompare(y.nome)).map(p => `<option value="${p.id}" ${p.id === b.id ? 'selected' : ''}>${esc(p.nome)}</option>`).join('')}</select></th></tr></thead><tbody>
  ${linha(praia ? `Classificação ${FEITO[est.plano]}` : 'Classificação', (p, i) => vs[i] && sinal(vs[i].sinal))}${praia ? parte('Areia', 'areia') + parte('Mar', 'mar') : parte('Chão', 'chao') + parte('Clima', 'calor')}${parte('Céu', 'ceu')}${linha('Melhor horário', (p, i) => jan[i])}
  ${praia ? linha('Água (IMA)', p => p.agua && esc(p.agua)) : linha('Distância', p => dist(p) && esc(dist(p))) + txt('Duração', 'dur') + txt('Dificuldade', 'dif') + txt('Tipo', 'modo')}${linha('Região', p => p.regiao)}${est.eu ? linha('De você, em linha reta', p => GEO[p.id] && `${num(longe(p), 1)} km`) : ''}${txt('Como chegar', 'acesso')}${txt('Infraestrutura', 'infra')}${txt('Estacionamento', 'estac')}${txt('Perigos', 'perigos')}${linha('Perfil', p => p.perfil?.length && esc(maiuscula(p.perfil.join(', '))))}${linha('Sua nota', p => media(p.id) && num(media(p.id), 1))}</tbody></table>
  <div class="linha"><button data-abrir="${b.id}">Abrir ${esc(b.nome.replace(/ \(.*/, ''))}</button></div>`; el.scrollTop = y; if (dias.length) verDia(tres() ? '#detalhe' : '#corpo', 0);
}

// Modo trilha: acompanha a posição sobre o traçado e avisa se a pessoa se afastar. Só funciona com o site aberto na tela.
let trilha = null; const caminhado = L.layerGroup().addTo(mapa);
function guardarTrilha(t) { try { if (t) localStorage.setItem('trilha-agora', JSON.stringify({ id: t.id, ini: t.ini, dentro: t.dentro, m: Math.round(t.m), pts: t.pts.slice(-1500) })); else localStorage.removeItem('trilha-agora'); } catch { /* sem armazenamento, vale até fechar */ } }
// Ponto do traçado mais próximo: d = distância até ele, ao = metros desde o início
function noTracado(c, [la, lo]) {
  const ky = 111320, kx = ky * Math.cos(la * Math.PI / 180), xy = c.map(([a, o]) => [(o - lo) * kx, (a - la) * ky]); let ac = 0, best = { d: Infinity };
  for (let i = 1; i < xy.length; i++) { const [x1, y1] = xy[i - 1], [x2, y2] = xy[i], dx = x2 - x1, dy = y2 - y1, L2 = dx * dx + dy * dy, u = L2 ? Math.max(0, Math.min(1, -(x1 * dx + y1 * dy) / L2)) : 0, x = x1 + u * dx, y = y1 + u * dy, d = Math.hypot(x, y), s = Math.sqrt(L2); if (d < best.d) best = { d, ao: ac + u * s, rumo: (Math.atan2(x, y) * 180 / Math.PI + 360) % 360 }; ac += s; }
  return { ...best, total: ac };
}
function apitar() { navigator.vibrate?.([400, 150, 400, 150, 400]); const s = trilha?.som; if (!s) return; s.resume?.(); for (const i of [0, 1, 2]) { const o = s.createOscillator(), v = s.createGain(); o.frequency.value = 880; v.gain.value = 0.35; o.connect(v).connect(s.destination); o.start(s.currentTime + i * 0.45); o.stop(s.currentTime + i * 0.45 + 0.28); } }
const travarTela = async () => { try { if (trilha && !document.hidden) trilha.tela = await navigator.wakeLock?.request('screen'); } catch { /* sem suporte, a pessoa mantém a tela acesa */ } };
document.addEventListener('visibilitychange', () => { if (trilha && !trilha.fim) travarTela(); });
const metros = m => m >= 1000 ? `${num(m / 1000, 1)} km` : `${num(Math.round(m / 10) * 10)} m`;
function acompanhar(p, volta) {
  if (trilha) return avisar('Já estou acompanhando uma trilha. Termine essa primeiro.'); if (!navigator.geolocation) return avisar('Este navegador não informa a localização.');
  let som = null; try { som = new (window.AudioContext ?? window.webkitAudioContext)(); som.resume(); } catch { /* sem som */ }
  trilha = { id: p.id, ini: volta?.ini ?? Date.now(), m: volta?.m ?? 0, pts: volta?.pts ?? [], fora: 0, dentro: !!volta?.dentro, seguir: true, som, linha: L.polyline(volta?.pts ?? [], { pane: 'caminho', color: '#2f6fde', weight: 4, opacity: 0.85, interactive: false }).addTo(caminhado) };
  clima.detalhe(...CENTRO.Centro, false).then(d => { if (trilha) trilha.sol = d.sol?.sunset?.find(s => s.startsWith(clima.diaLocal()))?.slice(11, 16); }).catch(() => {});
  document.body.classList.add('trilhando'); if (!largo()) altura(0); travarTela(); pintarTrilha('Procurando sua posição...');
  trilha.vigia = navigator.geolocation.watchPosition(andou, e => { if (e.code === 1) { avisar('Libere a localização no navegador para acompanhar a trilha.'); fecharTrilha(false); } else pintarTrilha('Sem sinal de GPS agora. Continuo tentando.'); }, { enableHighAccuracy: true, maximumAge: 3000, timeout: 30000 });
  trilha.relogio = setInterval(() => trilha && !trilha.fim && pintarTrilha(), 20e3);
}
function andou(g) {
  const t = trilha; if (!t || t.fim) return; const { latitude: la, longitude: lo, accuracy: ac } = g.coords, ll = [la, lo], ant = t.pts.at(-1);
  t.eu?.remove(); t.eu = L.layerGroup([L.circle(ll, { radius: Math.min(ac, 300), weight: 0, pane: 'eu', fillColor: '#2f6fde', fillOpacity: 0.15, interactive: false }), L.circleMarker(ll, { radius: 8, weight: 3, color: '#fff', pane: 'eu', fillColor: '#2f6fde', fillOpacity: 1, interactive: false })]).addTo(caminhado);
  if (ac <= 60) { const passo = ant ? mapa.distance(ant, ll) : 0; if (!ant || passo > Math.max(8, ac / 3)) { if (ant) t.m += passo; t.pts.push([+la.toFixed(5), +lo.toFixed(5)]); t.linha.addLatLng(ll); guardarTrilha(t); } }
  const n = noTracado(GEO[t.id].c[0], ll); t.n = n; t.ac = ac; if (!t.dentro && n.d <= 40 && ac <= 80) { t.dentro = true; t.ini = Date.now(); t.m = 0; t.pts = [[la, lo]]; t.linha.setLatLngs([ll]); guardarTrilha(t); } // conta tempo e distância a partir da chegada na trilha
  if (ac > 80) t.fora = 0; else if (t.dentro && n.d > Math.max(45, ac * 1.5)) { t.fora++; if (t.fora >= 3 && Date.now() - (t.apito ?? 0) > 25e3) { t.apito = Date.now(); apitar(); } } else if (n.d < 35) { if (t.fora >= 3) avisar('Você voltou para o traçado.'); t.fora = 0; }
  if (t.seguir) mapa.setView(ll, Math.max(16, mapa.getZoom()), { animate: !matchMedia('(prefers-reduced-motion:reduce)').matches }); pintarTrilha();
}
mapa.on('dragstart', () => { if (trilha) trilha.seguir = false; });
function pintarTrilha(msg) {
  const t = trilha, el = $('#guia'); if (!t) return; el.hidden = false; const p = porId[t.id], n = t.n, min = Math.round((Date.now() - t.ini) / 6e4), nomes = nomesPontas(GEO[t.id]), alerta = t.fora >= 3; el.classList.toggle('fora', alerta && !t.fim);
  const falta = t.sol ? emMin(t.sol) - (clima.horaAgora() * 60 + new Date().getMinutes()) : null;
  el.innerHTML = t.fim ? `<strong>${esc(p.nome)}</strong><p>Você levou ${duracao(min)} e andou ${metros(t.m)}.</p><div class="linha"><button class="cheio" data-fim-trilha="fui">Marcar como Já fui e comentar</button><button data-fim-trilha="nao">Fechar</button></div>` :
    `<div class="guiaTopo"><strong>${esc(p.nome)}</strong><button data-terminar>Terminar</button></div>` + (msg || !n ? `<p>${msg ?? 'Procurando sua posição...'}</p>` : alerta ? `<p class="grande">Você está a ${metros(n.d)} do traçado</p><p>Ele fica a ${clima.rumo(n.rumo)}. Se não reconhecer o caminho, volte por onde veio: é a linha azul.</p>` : t.ac > 80 ? `<p>GPS impreciso agora (erro de até ${metros(t.ac)}). Espere em um lugar mais aberto.</p>` : !t.dentro ? `<p class="grande">A ${metros(n.d)} do traçado</p><p>O aviso de desvio começa quando você chegar na trilha.</p>` : `<p class="grande">No traçado</p><p>${nomes[0]} a ${metros(n.ao)}, ${nomes[1].toLowerCase()} a ${metros(n.total - n.ao)}</p>`) +
    `<p class="leve">${t.dentro ? `${duracao(min)}, ${metros(t.m)} andados.` : ''}${falta != null && falta > 0 && falta < 180 ? ` <b>Faltam ${duracao(falta)} para o pôr do sol.</b>` : falta != null && falta <= 0 ? ' <b>Já passou do pôr do sol.</b>' : ''} Deixe a tela acesa. O traçado pode ter erro, então siga a sinalização.</p>`;
  document.documentElement.style.setProperty('--guia', el.offsetHeight + 'px');
}
function terminarTrilha() { const t = trilha; if (!t) return; navigator.geolocation.clearWatch(t.vigia); clearInterval(t.relogio); t.fim = Date.now(); guardarTrilha(null); t.tela?.release?.().catch(() => {}); pintarTrilha(); }
function fecharTrilha(foi) {
  const t = trilha; if (!t) return; const min = Math.round(((t.fim ?? Date.now()) - t.ini) / 6e4), texto = `Levei ${duracao(min)} e andei ${metros(t.m)}.`;
  navigator.geolocation.clearWatch(t.vigia); clearInterval(t.relogio); t.tela?.release?.().catch(() => {}); t.som?.close?.().catch(() => {}); guardarTrilha(null); trilha = null; caminhado.clearLayers(); $('#guia').hidden = true; document.body.classList.remove('trilhando'); document.documentElement.style.setProperty('--guia', '0px'); altura(foi && !largo() ? 2 : 1);
  if (!foi) return; rascunhos[t.id] = [rascunhos[t.id], texto].filter(Boolean).join('\n'); if (est.user) salvar(t.id, { status: 'fui', data: clima.diaLocal() }); else avisar('Entre com sua conta Google para salvar a visita.');
  if (est.aberta === t.id) { if ($('#mCom')) $('#mCom').value = rascunhos[t.id]; est.comp = null; ficha(porId[t.id]); } else abrir(t.id); desenhar(); contar(); setTimeout(() => $('.exp')?.scrollIntoView(), 60);
}
// Se o celular fechou o site no meio da trilha, oferece continuar
function retomar() {
  let v = null; try { v = JSON.parse(localStorage.getItem('trilha-agora')); } catch { /* nada salvo */ } if (!v || !porId[v.id] || !GEO[v.id] || !Array.isArray(v.pts) || !(Date.now() - v.ini < 12 * 36e5)) return guardarTrilha(null);
  const el = $('#guia'); el.hidden = false; el.innerHTML = `<strong>Continuar na trilha ${esc(porId[v.id].nome)}?</strong><p>O acompanhamento parou quando o site fechou.</p><div class="linha"><button class="cheio" id="seguirTrilha">Continuar</button><button id="largarTrilha">Descartar</button></div>`;
  $('#seguirTrilha').onclick = () => { if (est.aberta !== v.id) abrir(v.id); setTimeout(() => acompanhar(porId[v.id], v), 50); }; $('#largarTrilha').onclick = () => { guardarTrilha(null); el.hidden = true; };
}

// Gravação
function podeSalvar() { if (!nuvem.configurada) { avisar('A nuvem ainda não foi configurada.'); return false; } if (!est.user) { avisar('Entre com sua conta Google para salvar.'); return false; } return true; }
const erroSalvar = e => { console.error(e); avisar('Não salvou na nuvem. Tente de novo.'); };
function salvar(id, c) { if (!podeSalvar()) return false; est.meus[id] = { ...est.meus[id], ...c, notas: { ...est.meus[id]?.notas, ...c.notas }, coment: { ...est.meus[id]?.coment, ...c.coment } }; nuvem.salvar(id, c).catch(erroSalvar); return true; }
function ver(v) {
  est.vista = v; if (v !== 'melhores') est.cores = null; est.zerar &&= v === 'dados'; for (const b of document.querySelectorAll('nav button')) b.toggleAttribute('aria-current', b.dataset.v === v);
  desenhar(); corpo.scrollTop = 0; rota.clearLayers(); est.editaR = false; ({ explorar, melhores: () => melhores(), roteiro: () => roteiro(), comecar, dados })[v]();
}
function exportar() {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ app: 'guia-floripa', versao: 3, exportado: new Date().toISOString(), pontos: est.meus, roteiros: est.roteiros }, null, 2)], { type: 'application/json' }));
  a.download = `guia-floripa-backup-${clima.diaLocal()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
// Só aceita os campos e formatos conhecidos, venha o dado de um arquivo ou da nuvem
function limpo(d) {
  const x = {}, txt = (t, n) => typeof t === 'string' ? t.slice(0, n) : null, data = t => typeof t === 'string' && !isNaN(Date.parse(t));
  if (['quero', 'fui', ''].includes(d.status)) x.status = d.status; if (/^(\d{4}-\d\d-\d\d)?$/.test(d.data ?? 'x')) x.data = d.data; if (txt(d.obs, 1) != null) x.obs = txt(d.obs, 5000);
  x.coment = Object.fromEntries(Object.entries(d.coment ?? {}).filter(([k, c]) => /^[a-z0-9]{4,24}$/.test(k) && typeof c?.t === 'string' && data(c.em)).slice(0, 500).map(([k, c]) => [k, { t: txt(c.t, 2000), em: c.em, ...(data(c.ed) ? { ed: c.ed } : {}) }]));
  x.notas = Object.fromEntries(Object.keys(NOTAS).map(k => [k, d.notas?.[k]]).filter(([, n]) => Number.isInteger(n) && n >= 1 && n <= 5));
  if (Math.abs(d.pos?.lat) <= 90 && Math.abs(d.pos?.lon) <= 180) x.pos = { lat: +d.pos.lat, lon: +d.pos.lon }; return x;
}
const limparTudo = o => Object.fromEntries(Object.entries(o).filter(([id, d]) => Object.hasOwn(porId, id) && d && typeof d === 'object').map(([id, d]) => [id, limpo(d)]));
async function importar(arq) {
  try {
    if (arq.size > 5e6) throw 0; const j = JSON.parse(await arq.text()); if (j.app !== 'guia-floripa' || !j.pontos || typeof j.pontos !== 'object') throw 0;
    const ok = limparTudo(j.pontos), rs = limparRoteiros(j.roteiros ?? {}); await nuvem.importar(ok); for (const [k, r] of Object.entries(rs)) await nuvem.salvarRoteiro(k, r); avisar(`${Object.keys(ok).length} lugares importados.`);
  } catch { avisar('Não consegui importar. Confira se é um backup deste guia.'); }
}
// Sair também apaga a cópia local das anotações, para não ficar nada em aparelho emprestado
async function sair() {
  if (est.pendente) return avisar('Ainda há coisa para salvar. Conecte à internet, espere salvar e saia de novo.');
  guardarTrilha(null); try { await nuvem.sair(); } catch (e) { console.warn(e); } location.hash = ''; location.reload();
}
async function entrar() {
  if (!nuvem.configurada) return avisar('A nuvem ainda não foi configurada.');
  try { await nuvem.entrar(); } catch (e) { if (!/popup-closed|cancelled/.test(e.code ?? '')) avisar(/unauthorized-domain/.test(e.code) ? 'Este endereço não está nos domínios autorizados do Firebase.' : /popup-blocked/.test(e.code) ? 'O navegador bloqueou a janela de login. Libere pop-ups e tente de novo.' : 'O login não funcionou. Tente de novo.'); }
}
document.addEventListener('click', e => {
  if (e.target.id === 'tela') return e.target.close(); const b = e.target.closest('button'); if (!b) return; const d = b.dataset, id = est.aberta;
  if (b.id !== 'mais' && est.mais && !b.closest('#chips')) { est.mais = false; chips(); }
  if (b.id === 'mais') { est.mais = !est.mais; chips(); }
  else if (d.v) { if (!id && !largo() && nivel && est.vista === d.v) return altura(0); if (id && !tres()) { guardarRascunho(); est.vista = d.v; fechar(); } else ver(d.v); if (nivel === 0) altura(1); if (d.v === 'melhores') enquadrar(tudo()); }
  else if (b.id === 'abrir') altura(1); else if (b.id === 'dobrar') altura(nivel ? 0 : 1); else if (b.id === 'local' && trilha) { trilha.seguir = true; if (trilha.pts.length) mapa.setView(trilha.pts.at(-1), Math.max(16, mapa.getZoom())); } else if (b.id === 'local') mapa.locate({ enableHighAccuracy: true, timeout: 15000 });
  else if (d.abrir) abrir(d.abrir); else if ('fechar' in d) fechar();
  else if ('esconder' in d) { lembrar(!est.esconder); if (est.esconder && est.status === 'fui') est.status = ''; chips(); desenhar(); if (livre()) ver(est.vista); if (est.esconder) avisar('Visitados escondidos. Suas marcações continuam salvas.'); }
  else if (d.chip) { est[d.chip] = est[d.chip] === d.val ? '' : d.val; if (d.val === 'fui' && est.status === 'fui') lembrar(false); chips(); desenhar(); if (livre()) ver('explorar'); }
  else if (d.m) { est.tipoM = d.m; melhores(); } else if ('atualizar' in d) melhores();
  else if (d.diam || d.plano) { if (d.plano) est.plano = d.plano; else est.dia = +d.diam; repintar(); }
  else if (d.diap) { est.dia = +d.diap; if (est.dia && (est.hora < 6 || est.hora > 18)) est.hora = 10; repintar(); } else if ('atualizarFicha' in d) previsao(porId[id]);
  else if ('compartilhar' in d) compartilhar(porId[id]); else if ('comparar' in d) { guardarRascunho(); est.comp = { a: id }; comparar(); (tres() ? $('#detalhe') : corpo).scrollTop = 0; }
  else if ('voltarFicha' in d) { est.comp = null; est.previsao = null; ficha(porId[id]); (tres() ? $('#detalhe') : corpo).scrollTop = 0; }
  else if (d.foto) ampliar(id, +d.foto); else if ('fechaTela' in d) $('#tela').close(); else if (d.vira) ampliar($('#tela').dataset.id, +$('#tela').dataset.i + +d.vira);
  else if (d.rolar) { const r = b.parentElement.querySelector('.fotos'); r.scrollBy({ left: d.rolar * r.querySelector('figure').offsetWidth, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' }); }
  else if ('acompanhar' in d) acompanhar(porId[id]); else if ('terminar' in d) terminarTrilha(); else if ('fimTrilha' in d) fecharTrilha(d.fimTrilha === 'fui');
  else if ('adicionar' in d) adicionar(id); else if (d.rot) acaoRoteiro(d.rot, +d.n);
  else if (d.ponta) { const c = GEO[id].c[0]; if (d.ponta === '2') enquadrar(limites(id)); else enquadrar(L.latLng(d.ponta === '0' ? c[0] : c.at(-1)).toBounds(350)); if (!largo() && nivel === 2) altura(1); }
  else if (d.status) { const s = est.meus[id]?.status === d.status ? '' : d.status, c = { status: s }; if (s === 'fui' && !est.meus[id]?.data) c.data = clima.diaLocal(); if (salvar(id, c)) { if (c.data && $('#mData')) $('#mData').value = c.data; botoes(); desenhar(); contar(); } }
  else if ('postar' in d) { const t = $('#mCom'); if (gravarComentario(Date.now().toString(36) + Math.random().toString(36).slice(2, 6), t.value)) { t.value = ''; rascunhos[id] = ''; avisar('Comentário postado.'); } }
  else if (d.editar) { est.editando = d.editar; est.excluindo = null; pintarComentarios(); $('#mEdit').focus(); } else if (d.salvarCom) gravarComentario(d.salvarCom, $('#mEdit').value);
  else if (d.excluir) { est.excluindo = d.excluir; est.editando = null; pintarComentarios(); } else if ('cancelar' in d) { est.excluindo = est.editando = null; pintarComentarios(); }
  else if (d.excluirSim) { if (salvar(id, d.excluirSim === 'obs' ? { obs: '' } : { coment: { [d.excluirSim]: null } })) { est.excluindo = null; pintarComentarios(); avisar('Comentário excluído.'); } }
  else if (b.id === 'conta') est.user ? (livre() ? ver('dados') : (est.vista = 'dados', fechar())) : entrar(); else if ('entrar' in d) entrar(); else if ('sair' in d) sair();
  else if ('exportar' in d) exportar(); else if ('importar' in d) $('#arq').click();
  else if ('zerar' in d) { est.zerar = true; dados(); } else if ('zerarNao' in d) { est.zerar = false; dados(); }
  else if ('zerarSim' in d) { est.zerar = false; Promise.all([nuvem.apagar(Object.keys(est.meus)), ...Object.keys(est.roteiros).map(k => nuvem.apagarRoteiro(k))]).then(() => avisar('Tudo apagado.')).catch(erroSalvar); }
  else if ('pos' in d) { if (podeSalvar()) navigator.geolocation?.getCurrentPosition(g => { if (salvar(id, { pos: { lat: +g.coords.latitude.toFixed(5), lon: +g.coords.longitude.toFixed(5) } })) { avisar('Local marcado no mapa.'); desenhar(); if (est.aberta === id) { ficha(porId[id]); enquadrar(limites(id)); } } }, () => avisar('Não consegui sua localização. Libere o acesso no navegador.'), { enableHighAccuracy: true, timeout: 15000 }); }
});
document.addEventListener('input', e => {
  const t = e.target; if (t.id === 'hora') { est.hora = +t.value; pintarHora(); }
  if (t.id === 'busca') { if (est.vista === 'roteiro') est.editaR = false; if (!livre()) fechar(); if (largo() ? !nivel : nivel !== 2) altura(largo() ? 1 : 2); est.vista === 'explorar' ? (desenhar(), explorar()) : ver('explorar'); }
});
document.addEventListener('change', e => {
  const t = e.target; if (t.id === 'compB') { est.comp.b = t.value; comparar(); } if (t.id === 'rIni' || t.dataset.dur) mudarRoteiro(r => { if (t.id === 'rIni') r.ini = t.value || r.ini; else r.itens[+t.dataset.dur].min = +t.value; });
  if (t.id === 'mData') salvar(est.aberta, { data: t.value }); if (t.id === 'arq' && t.files[0]) importar(t.files[0]).finally(() => { t.value = ''; });
  if (t.id === 'fRegiao') { est.regiao = t.value; chips(); if (!livre()) fechar(); else if (est.vista === 'melhores') melhores(); else ver('explorar'); const v = visiveis().filter(p => GEO[p.id]); if (v.length) enquadrar(v.reduce((b, p) => b.extend(limites(p.id)), L.latLngBounds([]))); }
});
document.addEventListener('pointermove', e => { const g = e.target.closest?.('#graf'); if (!g || (e.pointerType === 'mouse' && !e.buttons)) return; const r = g.getBoundingClientRect(); est.hora = Math.max(0, Math.min(23, Math.round(((e.clientX - r.left) / r.width * 320 - 8) / 304 * 23))); $('#hora').value = est.hora; pintarHora(); });
document.addEventListener('mouseover', e => { if (!e.target.closest?.('#corpo,#detalhe')) return; const b = e.target.closest('[data-abrir]'); realce(b?.dataset.abrir ?? null); });
document.addEventListener('keydown', e => { if ($('#tela').open) { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') ampliar($('#tela').dataset.id, +$('#tela').dataset.i + (e.key === 'ArrowRight' ? 1 : -1)); return; } if (e.key === 'Escape' && est.aberta) fechar(); });
addEventListener('hashchange', () => mostrar(location.hash.slice(1) || null)); addEventListener('popstate', () => { if (!location.hash && est.aberta) mostrar(null); });
altura(1); chips(); ver('explorar'); if (porId[location.hash.slice(1)]) mostrar(location.hash.slice(1)); else { inicio(); mapa.fitBounds(tudo(), folga()); }
retomar(); let primeira = true;
nuvem.iniciar({
  aoUsuario: u => { est.user = u; primeira = true; $('#conta').textContent = u ? u.nome.split(' ')[0] : 'Entrar'; if (est.vista === 'dados' && livre()) dados(); },
  aoDados: (d, pendente) => {
    est.meus = limparTudo(d); est.pendente = pendente; desenhar(); contar();
    if (est.aberta) { if (primeira && est.user && $('#mData')) $('#mData').value = d[est.aberta]?.data ?? ''; botoes(); pintarNotas(); if (!est.editando) pintarComentarios(); } else if (tres()) inicio();
    if (livre()) { if (est.vista === 'dados') dados(); else if (est.vista === 'explorar') explorar(); } primeira = false;
  },
  aoRoteiros: (d, soCopia) => {
    const soltos = Object.entries(est.roteiros).filter(([k, r]) => r.solto && !d[k]); est.roteiros = limparRoteiros(d);
    for (const [k, r] of soltos) { if (soCopia) { est.roteiros[k] = r; continue; } const { solto, ...x } = r; est.roteiros[k] = x; nuvem.salvarRoteiro(k, x).catch(erroSalvar); } // montado antes de entrar na conta
    if (est.vista === 'roteiro' && livre() && !est.editaR) roteiro(true, true);
  },
  aoErro: e => { console.error(e); avisar('Sem acesso aos seus dados. Confira as regras do Firestore.'); },
}).catch(e => { console.error(e); avisar('Não consegui carregar a nuvem. Confira a internet.'); });
// Versão nova: baixa inteira em segundo plano e troca sozinha, menos no meio de um texto
if ('serviceWorker' in navigator) {
  const tinha = !!navigator.serviceWorker.controller; let trocou = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!tinha || trocou) return; trocou = true; if ($('#mCom')?.value.trim() || $('#mEdit') || Object.values(rascunhos).some(t => t?.trim())) avisar('Tem versão nova do guia. Recarregue quando terminar.'); else location.reload(); });
  navigator.serviceWorker.register('sw.js').then(r => setInterval(() => r?.update().catch(() => {}), 60 * 60e3)).catch(console.error);
}
