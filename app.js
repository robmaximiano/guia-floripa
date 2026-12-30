import { PONTOS, FONTES, COMECAR, PET_PADRAO, PESQUISA } from './dados.js';
import * as nuvem from './nuvem.js';
import * as clima from './clima.js';
const $ = s => document.querySelector(s), porId = Object.fromEntries(PONTOS.map(p => [p.id, p]));
const esc = t => String(t).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const CRIT = [['paisagem', 'Paisagem'], ['mar', 'Mar'], ['lotacao', 'Lotação'], ['dificuldade', 'Dificuldade real'], ['custo', 'Custo-benefício']];
const SINAL = { bom: 'Bom para ir', atencao: 'Atenção', evite: 'Evite' }, STATUS = { quero: 'Quero ir', fui: 'Já fui' };
const est = { vista: 'mapa', user: null, meus: {}, carregado: false, aberta: null, dia: 0, tipoM: 'praia', zerar: false };
const num = (x, c = 0) => x == null || !isFinite(x) ? 'sem dado' : x.toLocaleString('pt-BR', { maximumFractionDigits: c, minimumFractionDigits: c });
let tAviso; const avisar = m => { const a = $('#aviso'); a.textContent = m; a.hidden = false; clearTimeout(tAviso); tAviso = setTimeout(() => a.hidden = true, 5000); };
const normal = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();

// Mapa
const mapa = L.map('mapa', { zoomControl: false }).setView([-27.61, -48.49], 10);
L.control.zoom({ position: 'topright' }).addTo(mapa);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>' }).addTo(mapa);
new ResizeObserver(() => mapa.invalidateSize()).observe($('#mapa'));
const pinos = {};
const pos = p => { const m = est.meus[p.id]?.pos; return m ? [m.lat, m.lon] : p.lat == null ? null : [p.lat, p.lon]; };
const pinoHtml = p => `<i class="pino ${p.tipo} ${est.meus[p.id]?.status ?? ''} ${p.fechada ? 'fechada' : ''}"><b>${p.fechada ? '×' : est.meus[p.id]?.status === 'fui' ? '✓' : ''}</b></i>`;
function visiveis() {
  const b = normal($('#busca').value.trim()), r = $('#fRegiao').value, t = $('#fTipo').value, s = $('#fStatus').value;
  return PONTOS.filter(p => (!b || normal(p.nome).includes(b)) && (!r || p.regiao === r) && (!t || p.tipo === t) && (!s || (est.meus[p.id]?.status || 'nada') === s));
}
function desenharPinos() {
  const v = new Set(visiveis().map(p => p.id));
  for (const p of PONTOS) {
    const c = pos(p); if (!c) continue;
    const icone = L.divIcon({ className: 'alvo', html: pinoHtml(p), iconSize: [40, 40] });
    if (!pinos[p.id]) pinos[p.id] = L.marker(c, { icon: icone, title: p.nome, alt: `${p.nome}, ${p.tipo}` }).on('click', () => abrir(p.id));
    else pinos[p.id].setLatLng(c).setIcon(icone);
    v.has(p.id) ? pinos[p.id].addTo(mapa) : pinos[p.id].remove();
  }
}
const itemHtml = (p, sub, fim = '') => `<button class="item" data-abrir="${p.id}">${pinoHtml(p)}<span><strong>${esc(p.nome)}</strong><small>${esc(sub)}</small></span>${fim}</button>`;
function sub(p) { return [p.regiao, p.fechada ? 'fechada' : p.tipo === 'trilha' ? [p.dif, p.dist, p.dur].filter(Boolean).join(', ') || 'dados a confirmar' : p.mar || 'dados a confirmar', p.lat == null ? 'sem local confirmado no mapa' : ''].filter(Boolean).join(' · '); }

function lista() {
  const v = visiveis(), n = t => v.filter(p => p.tipo === t).length;
  $('#v-lista').innerHTML = `<p class="leve">${n('praia')} praias e ${n('trilha')} trilhas com esses filtros</p>` + (v.map(p => { const s = est.meus[p.id]?.status; return itemHtml(p, sub(p), s ? `<span class="tag ${s}">${STATUS[s]}</span>` : ''); }).join('') || '<p>Nada encontrado. Tire algum filtro.</p>');
}
function comecar() {
  const g = t => COMECAR.filter(([id]) => porId[id].tipo === t).map(([id, m]) => itemHtml(porId[id], m)).join('');
  $('#v-comecar').innerHTML = `<h2>Por onde começar</h2><p>Uma seleção para quem está conhecendo a ilha, da mais simples à mais puxada. A escolha é minha, com base nas fontes das fichas.</p><h3>5 praias</h3>${g('praia')}<h3>3 trilhas, nesta ordem</h3>${g('trilha')}
  <div class="caixa"><h3 style="margin-top:0">O que levar</h3><p><b>Praia:</b> água, protetor solar, chapéu, dinheiro ou cartão, sacola para o lixo.</p><p><b>Trilha:</b> água, lanche, tênis fechado, repelente, protetor, capa de chuva, celular carregado com o mapa já aberto, sacola para o lixo.</p>
  <p><b>Antes de sair:</b> veja a previsão, não vá com chuva, não vá sozinho, avise alguém e fique na trilha marcada. Emergência: Bombeiros, <a href="tel:193">193</a>.</p></div>`;
}
const quando = t => new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
async function melhores(forcar = false) {
  const el = $('#v-melhores'), topo = `<h2>Melhores para ${est.dia ? 'amanhã' : 'hoje'}</h2><div class="linha"><button data-dia="0" aria-pressed="${!est.dia}">Hoje</button><button data-dia="1" aria-pressed="${!!est.dia}">Amanhã</button><button data-tm="praia" aria-pressed="${est.tipoM === 'praia'}">Praias</button><button data-tm="trilha" aria-pressed="${est.tipoM === 'trilha'}">Trilhas</button></div>`;
  el.innerHTML = topo + '<p>Buscando a previsão...</p>';
  try {
    const d = await clima.buscar(PONTOS, forcar), dia = clima.diaLocal(est.dia);
    const r = $('#fRegiao').value, l = PONTOS.filter(p => p.tipo === est.tipoM && (!r || p.regiao === r)).map(p => [p, clima.avaliar(p, d, dia)]).filter(x => x[1]).sort((a, b) => b[1].nota - a[1].nota || a[0].nome.localeCompare(b[0].nome));
    el.innerHTML = topo + `<p class="leve">Previsão de ${quando(d.quando)}${d.offline ? ' (salva, sem internet)' : ''}. Considera das 8h às 18h${r ? `, só ${r}` : ''}.</p><div class="linha"><button data-atualizar>Atualizar previsão</button></div>` +
      l.map(([p, a]) => itemHtml(p, a.porques.join(', '), `<span class="sinal ${a.sinal}">${SINAL[a.sinal]}</span>`)).join('') + AVISO_MAR;
  } catch { el.innerHTML = topo + '<p>Não consegui buscar a previsão. Confira a internet e tente de novo.</p><div class="linha"><button data-atualizar>Tentar de novo</button></div>'; }
}
const AVISO_MAR = '<p class="leve">O semáforo é uma estimativa automática. No mar, vale a bandeira dos guarda-vidas. Previsão: <a href="https://open-meteo.com/" target="_blank" rel="noopener">Open-Meteo</a>. Água: <a href="https://balneabilidade.ima.sc.gov.br/" target="_blank" rel="noopener">IMA</a>.</p>';
function dados() {
  const m = Object.values(est.meus), c = s => m.filter(x => x.status === s).length;
  $('#v-dados').innerHTML = `<h2>Meus dados</h2>` + (!nuvem.configurada ? '<div class="alerta">A nuvem ainda não foi configurada, então nada é salvo por enquanto.</div>' : !est.user ? '<p>Entre com sua conta Google para salvar e ver suas marcações em qualquer aparelho.</p><button class="cheio" data-entrar>Entrar com Google</button>' :
    `<p>${esc(est.user.email ?? est.user.nome)}</p><p><b>${c('fui')}</b> visitados, <b>${c('quero')}</b> na lista de quero ir.</p><h3>Backup</h3><div class="linha"><button data-exportar>Exportar arquivo</button><button data-importar>Importar arquivo</button></div><input type="file" id="arq" accept="application/json,.json" hidden>
     <p class="leve">Importar substitui os pontos que estiverem no arquivo e mantém os outros.</p><h3>Apagar tudo</h3>${est.zerar ? '<div class="alerta"><p>Isso apaga todas as marcações, notas e observações, em todos os aparelhos. Não dá para desfazer.</p><div class="linha"><button class="perigo" data-zerar-sim>Apagar mesmo</button><button data-zerar-nao>Cancelar</button></div></div>' : '<button class="perigo" data-zerar>Resetar meus dados</button>'}<h3>Conta</h3><button data-sair>Sair</button>`) +
    `<h3>Sobre as informações</h3><p class="leve">Pesquisa feita em ${PESQUISA}. O que não foi confirmado aparece como "A confirmar". A posição dos pinos é aproximada.</p>`;
}

// Ficha
const d1 = (rot, v) => `<dt>${rot}</dt><dd>${v ? esc(v) : '<span class="falta">A confirmar</span>'}</dd>`;
function abrir(id) {
  est.aberta = id; const p = porId[id], f = $('#ficha'), m = est.meus[id] ?? {}, praia = p.tipo === 'praia';
  const campos = praia ? [['Mar', p.mar], ['Perigos', p.perigos], ['Como chegar', p.acesso], ['Estacionamento', p.estac], ['Infraestrutura', p.infra], ['Lotação', p.lotacao], ['Água (30/12/2026)', p.agua], ['Cães', p.pet ?? PET_PADRAO], ['Naturismo', p.naturismo ?? 'Sem indicação nas fontes consultadas.'], ['Melhor maré', p.mare], ['Melhor época', p.epoca], ['Perfil', p.perfil?.join(', ')]]
    : [['Dificuldade', p.dif], ['Distância', p.dist], ['Duração', p.dur], ['Desnível', p.desn], ['Percurso', p.modo], ['Início', p.inicio], ['Destino', p.destino], ['Como chegar', p.acesso], ['Regras', p.regra], ['Sombra', p.sombra], ['Trechos expostos', p.exposto], ['Água no caminho', p.agua], ['Sinal de celular', p.sinal], ['Perigos', p.perigos], ['Cães', p.pet ?? 'Proibidos em trilhas de unidade de conservação, que são a maioria.'], ['Melhor horário', 'Cedo, pelo calor (sugestão geral).']];
  const alvo = praia || !p.inicio ? p.nome : p.inicio;
  f.innerHTML = `<div class="topo"><div><h2 id="fNome">${esc(p.nome)}</h2><span class="leve">${praia ? 'Praia' : 'Trilha'} · ${p.regiao}</span></div><button data-fechar aria-label="Fechar ficha">Fechar</button></div>
  ${p.fechada ? `<div class="alerta"><b>Trilha fechada.</b> ${esc(p.fechada)}</div>` : ''}${p.extra ? `<p>${esc(p.extra)}</p>` : ''}
  <div class="linha" id="bStatus"></div><div class="caixa" id="prev"></div>
  <a class="rota" target="_blank" rel="noopener" href="https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(alvo + ', Florianópolis, SC')}">Abrir rota no Google Maps</a>
  <dl>${campos.map(c => d1(...c)).join('')}</dl>
  <h3>Minha visita</h3><label for="mData">Data</label><input type="date" id="mData" value="${esc(m.data ?? '')}">
  ${CRIT.map(([k, r]) => { const v = m.notas?.[k]; return `<div class="nota"><label for="n-${k}">${r}</label><input type="range" min="0" max="5" step="1" id="n-${k}" data-nota="${k}" value="${v ?? 0}"><output>${v == null ? 'sem nota' : v + ' de 5'}</output></div>`; }).join('')}
  <label for="mObs">Observações</label><textarea id="mObs" maxlength="5000">${esc(m.obs ?? '')}</textarea>
  ${pos(p) ? `<p class="leve">Pino em posição aproximada.</p>` : `<p class="leve">Sem local confirmado, por isso não aparece no mapa.</p>`}<div class="linha"><button data-pos>Estou aqui: ${pos(p) ? 'corrigir' : 'criar'} pino</button></div>
  <h3>Fontes</h3><ul class="fontes">${p.f.map(x => `<li><a href="${FONTES[x][1]}" target="_blank" rel="noopener">${esc(FONTES[x][0])}</a></li>`).join('')}</ul>`;
  f.hidden = false; f.scrollTop = 0; f.focus({ preventScroll: true }); botoes(); previsao(p);
  const c = pos(p); if (c && est.vista === 'mapa') mapa.panTo(innerWidth < 900 ? [c[0] - 90 / 2 ** (mapa.getZoom()), c[1]] : c);
}
function botoes() { const s = est.meus[est.aberta]?.status, b = $('#bStatus'); if (b) b.innerHTML = ['quero', 'fui'].map(k => `<button data-status="${k}" aria-pressed="${s === k}">${STATUS[k]}</button>`).join(''); }
async function previsao(p, forcar = false) {
  const el = $('#prev'); if (p.lat == null) { el.innerHTML = '<p>Sem previsão, porque o local ainda não foi confirmado.</p>'; return; }
  el.innerHTML = '<p>Buscando a previsão...</p>';
  try {
    const d = await clima.buscar(PONTOS, forcar); if (est.aberta !== p.id) return;
    const bloco = (rot, a) => a ? `<div><b>${rot}</b><p><span class="sinal ${a.sinal}">${SINAL[a.sinal]}</span></p><p>${esc(a.porques.join(', '))}</p><p>${num(a.tempMin)} a ${num(a.tempMax)} °C</p><p>Chuva: ${num(a.prob)}%, ${num(a.chuva, 1)} mm</p><p>Vento: ${num(a.vento)} km/h de ${clima.rumo(a.rumo)}, rajadas de ${num(a.rajada)}</p>${p.tipo === 'praia' ? `<p>Ondas: ${a.onda == null ? 'sem dado' : `${num(a.onda, 1)} m, ${num(a.periodo)} s`}</p>` : ''}<p>UV máximo: ${num(a.uv)}</p></div>` : `<div><b>${rot}</b><p>Sem dado.</p></div>`;
    el.innerHTML = `<h3 style="margin-top:0">Bom para ir?</h3><div class="dias">${bloco('Hoje', clima.avaliar(p, d, clima.diaLocal()))}${bloco('Amanhã', clima.avaliar(p, d, clima.diaLocal(1)))}</div><p class="leve">Atualizado em ${quando(d.quando)}${d.offline ? ' (salvo, sem internet)' : ''}.${p.tipo === 'praia' ? ' No mar, vale a bandeira dos guarda-vidas. Ondas em baía e lagoa podem sair imprecisas.' : ''}</p><button data-atualizar-ficha>Atualizar</button>`;
  } catch { if (est.aberta === p.id) el.innerHTML = '<p>Não consegui buscar a previsão. Confira a internet.</p><button data-atualizar-ficha>Tentar de novo</button>'; }
}
const fechar = () => { gravarTexto(); $('#ficha').hidden = true; est.aberta = null; };

// Gravação
function podeSalvar() {
  if (!nuvem.configurada) { avisar('A nuvem ainda não foi configurada, então não dá para salvar.'); return false; }
  if (!est.user) { avisar('Entre com sua conta Google para salvar.'); return false; }
  return true;
}
const erroSalvar = e => { console.error(e); avisar('Não salvou na nuvem. Tente de novo.'); };
function salvar(id, c) { if (!podeSalvar()) return false; est.meus[id] = { ...est.meus[id], ...c, notas: { ...est.meus[id]?.notas, ...c.notas } }; nuvem.salvar(id, c).catch(erroSalvar); return true; }
let tObs, obsId = null;
function gravarTexto() { clearTimeout(tObs); if (!obsId) return; const id = obsId, v = $('#mObs')?.value; obsId = null; if (v != null) salvar(id, { obs: v }); }
function redesenhar() { desenharPinos(); if (est.vista === 'lista') lista(); if (est.vista === 'dados') dados(); botoes(); }
function ir(v) {
  est.vista = v; est.zerar = false; for (const s of document.querySelectorAll('main>section')) s.hidden = s.id !== 'v-' + v;
  for (const b of document.querySelectorAll('nav button')) b.toggleAttribute('aria-current', b.dataset.v === v);
  $('#filtros').hidden = !['mapa', 'lista'].includes(v);
  if (v === 'mapa') mapa.invalidateSize(); else ({ lista, melhores, comecar, dados })[v]();
}
function exportar() {
  const b = new Blob([JSON.stringify({ app: 'guia-floripa', versao: 1, exportado: new Date().toISOString(), pontos: est.meus }, null, 2)], { type: 'application/json' }), a = document.createElement('a');
  a.href = URL.createObjectURL(b); a.download = `guia-floripa-backup-${clima.diaLocal()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
}
async function importar(arq) {
  try {
    const j = JSON.parse(await arq.text()); if (j.app !== 'guia-floripa' || !j.pontos || typeof j.pontos !== 'object') throw 0;
    const ok = {}; for (const [id, d] of Object.entries(j.pontos)) {
      if (!porId[id] || !d || typeof d !== 'object') continue; const x = {};
      if (['quero', 'fui', ''].includes(d.status)) x.status = d.status;
      if (/^(\d{4}-\d\d-\d\d)?$/.test(d.data ?? 'x')) x.data = d.data;
      if (typeof d.obs === 'string') x.obs = d.obs.slice(0, 5000);
      x.notas = Object.fromEntries(CRIT.map(c => [c[0], d.notas?.[c[0]]]).filter(([, n]) => Number.isInteger(n) && n >= 0 && n <= 5));
      if (isFinite(d.pos?.lat) && isFinite(d.pos?.lon)) x.pos = { lat: +d.pos.lat, lon: +d.pos.lon };
      ok[id] = x;
    }
    await nuvem.importar(ok); avisar(`${Object.keys(ok).length} pontos importados.`);
  } catch (e) { avisar('Não consegui importar. Confira se é um backup deste guia.'); }
}
async function entrar() {
  if (!nuvem.configurada) return avisar('A nuvem ainda não foi configurada.');
  try { await nuvem.entrar(); } catch (e) { if (!/popup-closed|cancelled/.test(e.code ?? '')) avisar(/unauthorized-domain/.test(e.code) ? 'Este endereço não está nos domínios autorizados do Firebase.' : /popup-blocked/.test(e.code) ? 'O navegador bloqueou a janela de login. Libere pop-ups e tente de novo.' : 'O login não funcionou. Tente de novo.'); }
}
document.addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if (d.v) ir(d.v); else if (d.abrir) { if (est.aberta) gravarTexto(); abrir(d.abrir); }
  else if ('fechar' in d) fechar();
  else if (d.status) { const s = est.meus[est.aberta]?.status === d.status ? '' : d.status, c = { status: s }; if (s === 'fui' && !est.meus[est.aberta]?.data) c.data = clima.diaLocal(); if (salvar(est.aberta, c)) { if (c.data) $('#mData').value = c.data; redesenhar(); } }
  else if (d.dia) { est.dia = +d.dia; melhores(); } else if (d.tm) { est.tipoM = d.tm; melhores(); }
  else if ('atualizar' in d) melhores(true); else if ('atualizarFicha' in d) previsao(porId[est.aberta], true);
  else if (b.id === 'conta') est.user ? ir('dados') : entrar(); else if ('entrar' in d) entrar(); else if ('sair' in d) nuvem.sair();
  else if ('exportar' in d) exportar(); else if ('importar' in d) $('#arq').click();
  else if ('zerar' in d) { est.zerar = true; dados(); } else if ('zerarNao' in d) { est.zerar = false; dados(); }
  else if ('zerarSim' in d) { est.zerar = false; nuvem.apagar(Object.keys(est.meus)).then(() => avisar('Tudo apagado.')).catch(erroSalvar); }
  else if ('pos' in d) { const id = est.aberta; if (!podeSalvar()) return; navigator.geolocation?.getCurrentPosition(g => { if (salvar(id, { pos: { lat: +g.coords.latitude.toFixed(5), lon: +g.coords.longitude.toFixed(5) } })) { redesenhar(); avisar('Pino salvo na sua posição.'); } }, () => avisar('Não consegui sua localização. Libere o acesso no navegador.'), { enableHighAccuracy: true, timeout: 15000 }); }
});
document.addEventListener('input', e => {
  const t = e.target; if (t.dataset.nota) t.nextElementSibling.textContent = t.value + ' de 5';
  if (t.id === 'mObs') { obsId = est.aberta; clearTimeout(tObs); tObs = setTimeout(gravarTexto, 900); }
  if (t.closest('#filtros')) redesenhar();
});
document.addEventListener('change', e => {
  const t = e.target; if (t.dataset.nota) salvar(est.aberta, { notas: { [t.dataset.nota]: +t.value } });
  if (t.id === 'mData') salvar(est.aberta, { data: t.value }); if (t.id === 'mObs') gravarTexto();
  if (t.id === 'arq' && t.files[0]) importar(t.files[0]).finally(() => { t.value = ''; });
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && est.aberta) fechar(); });
addEventListener('pagehide', gravarTexto); document.addEventListener('visibilitychange', () => document.hidden && gravarTexto());
ir('mapa'); desenharPinos();
nuvem.iniciar({
  aoUsuario: u => { est.user = u; $('#conta').textContent = u ? u.nome.split(' ')[0] : 'Entrar'; if (!u) $('#sinc').textContent = ''; if (est.vista === 'dados') dados(); },
  aoDados: (d, pendente) => {
    const primeira = !est.carregado; est.meus = d; est.carregado = !!est.user; $('#sinc').textContent = est.user ? (pendente ? 'Salvando...' : 'Salvo na nuvem') : ''; redesenhar();
    if (primeira && est.user && est.aberta && !obsId) abrir(est.aberta);
  },
  aoErro: e => { console.error(e); avisar('Sem acesso aos seus dados. Confira as regras do Firestore.'); },
}).catch(e => { console.error(e); avisar('Não consegui carregar a nuvem. Confira a internet.'); });
if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(console.error);
