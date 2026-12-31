// Previsão do Open-Meteo, buscada só quando a pessoa abre um lugar ou a aba Melhores.
const H = 'temperature_2m,apparent_temperature,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index,is_day';
const TZ = '&timezone=America%2FSao_Paulo', MIN = 60e3, memo = new Map();
export const diaLocal = (mais = 0) => new Date(Date.now() + mais * 864e5).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
export const horaAgora = () => +new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }).slice(0, 2);
async function pega(u) {
  const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status);
  const j = await r.json(), salvo = r.headers.get('x-guia-cache');
  return { lista: Array.isArray(j) ? j : [j], quando: salvo ? +salvo : Date.now(), offline: !!salvo };
}
async function guardado(chave, forcar, fn) {
  const m = memo.get(chave); if (m && !forcar && Date.now() - m.quando < 30 * MIN) return m;
  const v = await fn(); memo.set(chave, v); return v;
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
    pega(`https://api.open-meteo.com/v1/forecast?${c}&hourly=${H}&past_days=1&forecast_days=2`),
    pega(`https://marine-api.open-meteo.com/v1/marine?${c}&hourly=wave_height,wave_period,wave_direction,sea_surface_temperature&forecast_days=2`).catch(() => null),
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
// Nota do dia, de 0 a 100, das 8h às 18h (se for hoje, só as horas que faltam).
export function avaliar(p, d, dia) {
  if (!d?.t) return null;
  const ini = dia === diaLocal() ? Math.min(Math.max(8, horaAgora()), 18) : 8, idx = indice(d.t, dia, ini, 18); if (!idx.length) return null;
  const v = c => idx.map(i => d.t[c]?.[i]), im = indice(d.m, dia, ini, 18);
  const chuvaAntes = d.t.precipitation.slice(Math.max(0, idx[0] - 24), idx[0]).reduce((a, b) => a + (b ?? 0), 0);
  const r = { tMax: max(v('temperature_2m')), prob: max(v('precipitation_probability')) ?? 0, mm: v('precipitation').reduce((a, b) => a + (b ?? 0), 0), vento: med(v('wind_speed_10m')) ?? 0, raj: max(v('wind_gusts_10m')), uv: max(v('uv_index')), onda: max(im.map(i => d.m.wave_height?.[i])), porques: [] };
  let n = 100; const tira = (q, m) => { n -= q; r.porques.push(m); };
  if (v('weather_code').some(c => c >= 95)) tira(70, 'risco de trovoada');
  if (r.prob >= 70 || r.mm >= 5) tira(40, 'chuva provável'); else if (r.prob >= 40 || r.mm >= 1) tira(18, 'pode chover');
  if (p.tipo === 'praia') {
    const dir = mediaRumo(v('wind_direction_10m').filter(x => x != null)), f = r.vento * abrigo(p, dir), dif = frente(p, dir), ss = idx.map(i => sensacao(p, { vento: d.t.wind_speed_10m?.[i], dir: d.t.wind_direction_10m?.[i], sens: d.t.apparent_temperature?.[i] ?? d.t.temperature_2m?.[i] }));
    r.sens = med(ss); r.agua = med(im.map(i => d.m.sea_surface_temperature?.[i]));
    r.lado = r.vento < 8 ? 'vento fraco' : dif == null ? 'vento' : dif > 100 ? 'abrigada do vento' : dif > 60 ? 'vento de lado' : 'vento de frente';
    if (r.sens < 17) tira(50, 'frio na areia'); else if (r.sens < 20) tira(32, 'friozinho na areia'); else if (r.sens < 23) tira(14, 'fresco na areia'); else if (r.sens > 37) tira(25, 'calor extremo');
    if (f >= 30) tira(40, 'vento forte, areia voando'); else if (f >= 20) tira(18, 'vento incomoda'); else if (f >= 14 && r.sens < 24) tira(8, 'vento gelado');
    if (r.onda != null && p.exposta) { if (r.onda >= 2) tira(p.exposta === 2 ? 40 : 25, 'ondas grandes'); else if (r.onda >= 1.3) tira(p.exposta === 2 ? 20 : 10, 'mar mexido'); }
    if (r.onda == null && p.exposta === 2) tira(31, 'sem dado de ondas, mar aberto');
    if (/^Imprópria/.test(p.agua ?? '')) tira(45, 'água imprópria na última consulta');
  } else {
    if (chuvaAntes >= 10) tira(30, 'choveu bastante antes, trilha molhada'); else if (chuvaAntes >= 3) tira(12, 'pode ter lama');
    if (r.tMax >= 32) tira(25, 'muito calor'); else if (r.tMax >= 29) tira(10, 'calor');
    if (r.raj >= 55) tira(25, 'rajadas fortes');
  }
  if (r.uv >= 8) r.porques.push('UV muito alto');
  if (p.fechada) { n = 0; r.porques = ['trilha fechada']; }
  r.nota = Math.max(0, Math.min(100, Math.round(n))); r.sinal = r.nota >= 70 ? 'bom' : r.nota >= 45 ? 'atencao' : 'evite';
  r.motivos = [...r.porques]; if (!r.porques.length) r.porques.push(p.tipo === 'praia' ? `tempo firme, ${r.lado}` : 'tempo firme e vento fraco');
  return r;
}
// Maior sequência de horas boas entre 6h e 18h.
export function janela(p, hs, ehHoje) {
  const agora = horaAgora(); let melhor = null, ini = null;
  const boa = h => h.h >= 6 && h.h < 18 && (!ehHoje || h.h >= agora) && (h.prob ?? 0) < 35 && (h.mm ?? 0) < 0.3 && !(h.cod >= 95) && (p.tipo === 'trilha' ? h.temp < 31 && !(h.raj >= 55) : sensacao(p, h) >= 21 && h.vento * abrigo(p, h.dir) < 25 && !(p.exposta === 2 && h.onda >= 2));
  for (const h of [...hs, { h: 99 }]) { if (h.h < 99 && boa(h)) ini ??= h.h; else if (ini != null) { const f = Math.min(h.h, 18); if (f - ini >= 2 && (!melhor || f - ini > melhor[1] - melhor[0])) melhor = [ini, f]; ini = null; } }
  return melhor;
}
