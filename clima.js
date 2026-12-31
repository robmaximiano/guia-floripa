// Previsão do Open-Meteo. Fica guardada por 30 minutos e se renova sozinha enquanto o site está aberto.
const H = 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day';
const TZ = '&timezone=America%2FSao_Paulo', MIN = 60e3, memo = new Map(), indo = new Map();
export const diaLocal = (mais = 0) => new Date(Date.now() + mais * 864e5).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
export const horaAgora = () => +new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).slice(0, 2);
async function pega(u) {
  const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(), salvo = r.headers.get('x-guia-cache');
  return { lista: Array.isArray(j) ? j : [j], quando: salvo ? +salvo : Date.now(), offline: !!salvo };
}
async function guardado(chave, forcar, fn) {
  const m = memo.get(chave); if (m && !forcar && Date.now() - m.quando < 30 * MIN) return m;
  if (indo.has(chave)) return indo.get(chave); // já está buscando: aproveita o mesmo pedido
  const v = fn().then(x => { memo.set(chave, x); return x; }).finally(() => indo.delete(chave)); indo.set(chave, v); return v;
}
// Detalhe de um lugar: hoje e mais 6 dias, hora a hora.
export const detalhe = (lat, lon, praia, forcar) => guardado(`d${lat},${lon}`, forcar, async () => {
  const c = `latitude=${lat}&longitude=${lon}${TZ}`;
  const [t, m] = await Promise.all([
    pega(`https://api.open-meteo.com/v1/forecast?${c}&hourly=${H}&daily=sunrise,sunset&past_days=1&forecast_days=7`),
    praia ? pega(`https://marine-api.open-meteo.com/v1/marine?${c}&hourly=wave_height,wave_period,wave_direction,sea_surface_temperature&forecast_days=7`).catch(() => null) : null,
  ]);
  return { quando: t.quando, offline: t.offline, t: t.lista[0].hourly, sol: t.lista[0].daily, m: m?.lista[0]?.hourly };
});
// Ranking: agrupa os lugares em quadrados de uns 5 km para não pedir a mesma previsão várias vezes.
export const grade = (lugares, forcar) => guardado('grade', forcar, async () => {
  const cel = ([a, o]) => (Math.round(a * 20) / 20).toFixed(2) + ',' + (Math.round(o * 20) / 20).toFixed(2);
  const cs = [...new Set(lugares.map(l => cel(l.c)))], u = cs.map(c => c.split(','));
  const c = `latitude=${u.map(x => x[0])}&longitude=${u.map(x => x[1])}${TZ}`;
  const [t, m] = await Promise.all([
    pega(`https://api.open-meteo.com/v1/forecast?${c}&hourly=${H}&past_days=1&forecast_days=7`),
    pega(`https://marine-api.open-meteo.com/v1/marine?${c}&hourly=wave_height,wave_period,wave_direction,sea_surface_temperature&forecast_days=7`).catch(() => null),
  ]);
  const por = {}; lugares.forEach(l => { const i = cs.indexOf(cel(l.c)); por[l.id] = { t: t.lista[i]?.hourly, m: m?.lista[i]?.hourly }; });
  return { quando: t.quando, offline: t.offline, por };
});
// Altitude ao longo da trilha (modelo de terreno de 90 m, então é estimativa).
export const altitude = pts => guardado('a' + pts[0] + pts.length, false, async () => {
  const n = Math.min(80, pts.length), p = Array.from({ length: n }, (_, i) => pts[Math.round(i * (pts.length - 1) / Math.max(1, n - 1))]);
  const r = await pega(`https://api.open-meteo.com/v1/elevation?latitude=${p.map(x => x[0])}&longitude=${p.map(x => x[1])}`);
  return { quando: Infinity, alt: r.lista[0].elevation };
});
const max = a => { const v = a.filter(x => x != null); return v.length ? Math.max(...v) : null; };
const med = a => { const v = a.filter(x => x != null); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
const RUMOS = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
export const rumo = g => RUMOS[Math.round(g / 45) % 8];
const mediaRumo = d => { let x = 0, y = 0; d.forEach(g => { x += Math.cos(g * Math.PI / 180); y += Math.sin(g * Math.PI / 180); }); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; };
const indice = (h, dia, a, b) => h ? h.time.flatMap((t, i) => t.startsWith(dia) && +t.slice(11, 13) >= a && +t.slice(11, 13) <= b ? [i] : []) : [];
export const horas = (d, dia) => indice(d.t, dia, 0, 23).map(i => {
  const t = d.t.time[i], k = d.m?.time.indexOf(t) ?? -1, g = c => d.t[c]?.[i] ?? null;
  return { h: +t.slice(11, 13), temp: g('temperature_2m'), prob: g('precipitation_probability'), mm: g('precipitation'), cod: g('weather_code'), sens: g('apparent_temperature') ?? g('temperature_2m'), agua: k < 0 ? null : d.m.sea_surface_temperature?.[k] ?? null, vento: g('wind_speed_10m'), dir: g('wind_direction_10m'), raj: g('wind_gusts_10m'), uv: g('uv_index'), dia: g('is_day'), onda: k < 0 ? null : d.m.wave_height?.[k] ?? null, per: k < 0 ? null : d.m.wave_period?.[k] ?? null };
});
const frente = (p, dir) => p.face == null || dir == null ? null : Math.abs(((dir - p.face + 540) % 360) - 180); // 0 = vento vem do mar
// Vento que vem de terra chega mais fraco na areia, então conta pela metade. O vento de frente ou de lado conta inteiro.
const abrigo = (p, dir) => { const f = frente(p, dir); return f != null && f > 100 ? 0.5 : 1; };
// Sensação na areia: a sensação térmica da previsão, devolvendo o frio do vento que não chega (0,7 °C por m/s, fórmula de Steadman).
export const sensacao = (p, h) => p.tipo !== 'praia' || h.vento == null ? h.sens : h.sens + 0.7 * (1 - abrigo(p, h.dir)) * h.vento / 3.6;
// O que a pessoa quer fazer na praia muda o peso de cada parte.
export const PLANOS = { completo: 'Dia completo', mar: 'Entrar no mar', areia: 'Ficar na areia' };
const PESO = { completo: { ceu: 1, areia: 1, mar: 1 }, mar: { ceu: 1, areia: 0.7, mar: 1.5 }, areia: { ceu: 1.1, areia: 1.1, mar: 0.15 } };
export const NIVEIS = { otima: 'Ótima', boa: 'Boa', razoavel: 'Razoável', fraca: 'Fraca', evite: 'Evite' };
export const nivelDe = n => n >= 85 ? 'otima' : n >= 70 ? 'boa' : n >= 50 ? 'razoavel' : n >= 30 ? 'fraca' : 'evite';
const entre = (x, a, b) => Math.max(a, Math.min(b, x));
// Céu: conta quantas horas têm chuva ou trovoada, e quando. Chuva só no fim da tarde não estraga a manhã.
function verCeu(hs) {
  const t = hs.filter(h => h.cod >= 95), ch = hs.filter(h => h.prob >= 50 || h.mm >= 0.5 || h.cod >= 95), parte = ch.length / hs.length, prob = max(hs.map(h => h.prob)) ?? 0;
  if (t.length) { const cedo = t[0].h - hs[0].h >= 4; return { tira: cedo ? 26 : 70, texto: cedo ? `risco de trovoada a partir das ${t[0].h}h` : 'risco de trovoada' }; }
  if (parte >= 0.6) return { tira: 48, texto: 'chuva em boa parte do dia' };
  if (parte) { const ini = ch[0].h, fim = ch.at(-1).h; return { tira: 8 + parte * 45, texto: ini - hs[0].h >= 3 ? `pode chover a partir das ${ini}h` : fim < hs.at(-1).h - 3 ? `pode chover até ${fim + 1}h` : 'pode chover' }; }
  const nub = hs.filter(h => h.cod === 3 || h.cod === 45 || h.cod === 48).length / hs.length, sol = hs.filter(h => h.cod <= 1).length / hs.length;
  return { tira: nub * 12 + (prob >= 30 ? 5 : 0), texto: nub >= 0.6 ? 'nublado, sem chuva' : sol >= 0.6 ? 'sol' : 'sol entre nuvens' };
}
function verAreia(p, hs, r) {
  const dir = mediaRumo(hs.map(h => h.dir).filter(x => x != null)), ab = abrigo(p, dir), f = r.vento * ab, dif = frente(p, dir), s = r.sens = med(hs.map(h => sensacao(p, h)));
  r.lado = r.vento < 8 ? 'vento fraco' : dif == null ? 'vento' : dif > 100 ? 'abrigada do vento' : dif > 60 ? 'vento de lado' : 'vento de frente';
  const base = s < 17 ? 'fria' : s < 21 ? 'friozinha' : s < 24 ? 'fresca' : s < 29 ? 'agradável' : s <= 34 ? 'quente' : 'muito quente';
  const ar = f >= 30 ? ', com areia voando' : f >= 20 ? ', com vento forte' : r.vento >= 12 && ab < 1 ? ', abrigada do vento' : f >= 14 ? ', com vento' : r.vento < 8 ? ', sem vento' : '';
  return { tira: entre((26 - s) * 6, 0, 60) + entre((s - 34) * 8, 0, 30) + entre((f - 10) * 1.6, 0, 50), texto: base + ar };
}
function verMar(p, plano, r) {
  const o = r.onda, e = p.exposta, lagoa = /^lagoa-(conceicao|peri)/.test(p.id); let tira = 0, texto = lagoa ? 'lagoa, sem ondas' : 'calmo, de baía';
  if (e && o == null) { tira = e === 2 ? 31 : 12; texto = 'sem dado de ondas'; }
  else if (e) { tira = e === 2 ? 6 + entre((o - 0.7) * 26, 0, 42) : entre((o - 0.9) * 14, 0, 25); texto = o < 0.6 ? 'com poucas ondas' : o < 1.2 ? 'com ondas' : o < 1.8 ? 'mexido' : 'agitado'; if (e === 1) texto += ', com trechos protegidos'; }
  if (plano === 'mar') tira += e === 2 ? 15 : e === 1 ? 5 : 0; // mar aberto tem corrente de retorno mesmo com onda pequena
  if (r.agua != null && r.agua < 19) { tira += 6; texto += ', água fria'; }
  if (/^Imprópria/.test(p.agua ?? '')) { tira = 48; texto = 'água imprópria na última consulta'; r.impropria = true; }
  return { tira, texto };
}
// Nota do dia, de 0 a 100, das 8h às 18h (se for hoje, só as horas que faltam). A pessoa vê a palavra e os porquês, não o número.
export function avaliar(p, d, dia, plano = 'completo') {
  if (!d?.t) return null; if (p.tipo !== 'praia') plano = 'completo';
  const ini = dia === diaLocal() ? Math.min(Math.max(8, horaAgora()), 18) : 8, hs = horas(d, dia).filter(h => h.h >= ini && h.h <= 18 && h.temp != null); if (!hs.length) return null;
  const v = k => hs.map(h => h[k]), r = { plano, tMax: max(v('temp')), prob: max(v('prob')) ?? 0, vento: med(v('vento')) ?? 0, raj: max(v('raj')), uv: max(v('uv')), onda: max(v('onda')), agua: med(v('agua')), sens: null, impropria: false };
  const ceu = verCeu(hs); let partes;
  if (p.tipo === 'praia') partes = { ceu, areia: verAreia(p, hs, r), mar: verMar(p, plano, r) };
  else {
    const i0 = d.t.time.indexOf(`${dia}T${String(ini).padStart(2, '0')}:00`), antes = d.t.precipitation.slice(Math.max(0, i0 - 24), Math.max(0, i0)).reduce((a, b) => a + (b ?? 0), 0), s = r.sens = max(v('sens'));
    partes = { ceu, chao: { tira: entre(antes * 2.6, 0, 34), texto: antes >= 10 ? 'molhado, choveu bastante antes' : antes >= 3 ? 'pode ter lama' : 'deve estar seco' },
      calor: { tira: entre((s - 28) * 4, 0, 34) + (r.raj >= 55 ? 25 : 0), texto: (s >= 34 ? 'calor forte' : s >= 30 ? 'quente' : s >= 22 ? 'agradável' : 'fresco') + (r.raj >= 55 ? ', com rajadas fortes' : '') } };
  }
  let n = 100; for (const [k, x] of Object.entries(partes)) { n -= x.tira * (PESO[plano][k] ?? 1); x.sinal = nivelDe(100 - x.tira * 1.4); }
  if (r.impropria && plano === 'mar') n = Math.min(n, 20);
  r.fechada = !!p.fechada; r.nota = p.fechada ? 0 : Math.max(0, Math.min(100, Math.round(n))); r.sinal = nivelDe(r.nota); r.partes = partes;
  return r;
}
// Maior sequência de horas boas entre 6h e 18h.
export function janela(p, hs, ehHoje) {
  const agora = horaAgora(); let melhor = null, ini = null;
  const boa = h => h.h >= 6 && h.h < 18 && (!ehHoje || h.h >= agora) && (h.prob ?? 0) < 35 && (h.mm ?? 0) < 0.3 && !(h.cod >= 95) && (p.tipo === 'trilha' ? h.temp < 31 && !(h.raj >= 55) : sensacao(p, h) >= 21 && h.vento * abrigo(p, h.dir) < 25 && !(p.exposta === 2 && h.onda >= 2));
  for (const h of [...hs, { h: 99 }]) { if (h.h < 99 && boa(h)) ini ??= h.h; else if (ini != null) { const f = Math.min(h.h, 18); if (f - ini >= 2 && (!melhor || f - ini > melhor[1] - melhor[0])) melhor = [ini, f]; ini = null; } }
  return melhor;
}
