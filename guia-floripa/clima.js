// Previsão do Open-Meteo, buscada só quando a pessoa pede. Uma chamada cobre todos os pontos.
const H = 'temperature_2m,precipitation_probability,precipitation,weather_code,wind_speed_10m,wind_direction_10m,wind_gusts_10m,uv_index';
let cache = null;
export const horario = () => cache?.quando ?? null;
export async function buscar(pontos, forcar = false) {
  if (cache && !forcar && Date.now() - cache.quando < 30 * 60e3) return cache;
  const ps = pontos.filter(p => p.lat != null);
  const loc = `latitude=${ps.map(p => p.lat)}&longitude=${ps.map(p => p.lon)}&timezone=America%2FSao_Paulo`;
  const praias = ps.filter(p => p.tipo === 'praia');
  const locM = `latitude=${praias.map(p => p.lat)}&longitude=${praias.map(p => p.lon)}&timezone=America%2FSao_Paulo`;
  const pega = async u => { const r = await fetch(u); if (!r.ok) throw new Error('HTTP ' + r.status); const j = await r.json(); return { lista: Array.isArray(j) ? j : [j], antigo: r.headers.get('x-guia-cache') }; };
  const [t, m] = await Promise.all([
    pega(`https://api.open-meteo.com/v1/forecast?${loc}&hourly=${H}&past_days=1&forecast_days=2`),
    pega(`https://marine-api.open-meteo.com/v1/marine?${locM}&hourly=wave_height,wave_period,wave_direction&forecast_days=2`).catch(() => null),
  ]);
  const por = {};
  ps.forEach((p, i) => { por[p.id] = { t: t.lista[i]?.hourly }; });
  if (m) praias.forEach((p, i) => { por[p.id].m = m.lista[i]?.hourly; });
  cache = { quando: t.antigo ? Number(t.antigo) : Date.now(), offline: !!t.antigo, semOndas: !m, por };
  return cache;
}
export const diaLocal = (mais = 0) => new Date(Date.now() + mais * 864e5).toLocaleDateString('sv-SE', { timeZone: 'America/Sao_Paulo' });
const max = a => { const v = a.filter(x => x != null); return v.length ? Math.max(...v) : null; };
const med = a => { const v = a.filter(x => x != null); return v.length ? v.reduce((x, y) => x + y, 0) / v.length : null; };
const RUMOS = ['norte', 'nordeste', 'leste', 'sudeste', 'sul', 'sudoeste', 'oeste', 'noroeste'];
export const rumo = g => RUMOS[Math.round(g / 45) % 8];
function mediaRumo(d) { let x = 0, y = 0; d.forEach(g => { x += Math.cos(g * Math.PI / 180); y += Math.sin(g * Math.PI / 180); }); return (Math.atan2(y, x) * 180 / Math.PI + 360) % 360; }

// Resume o dia (das 8h às 18h; se for hoje, só as horas que faltam) e dá nota de 0 a 100.
export function avaliar(p, dados, dia) {
  const h = dados?.por[p.id]?.t; if (!h?.time) return null;
  const agora = new Date().toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', hourCycle: 'h23' }) | 0;
  const ini = dia === diaLocal() ? Math.min(Math.max(8, agora), 18) : 8;
  const idx = h.time.map((t, i) => [t, i]).filter(([t]) => t.startsWith(dia) && +t.slice(11, 13) >= ini && +t.slice(11, 13) <= 18).map(x => x[1]);
  if (!idx.length) return null;
  const v = c => idx.map(i => h[c]?.[i]);
  const antes = h.time.map((t, i) => [t, i]).filter(([t]) => t < `${dia}T${String(ini).padStart(2, '0')}`).slice(-24).map(x => h.precipitation?.[x[1]] ?? 0);
  const r = {
    ini, tempMin: Math.min(...v('temperature_2m').filter(x => x != null)), tempMax: max(v('temperature_2m')), prob: max(v('precipitation_probability')),
    chuva: v('precipitation').reduce((a, b) => a + (b ?? 0), 0), chuvaAntes: antes.reduce((a, b) => a + b, 0),
    vento: med(v('wind_speed_10m')), rajada: max(v('wind_gusts_10m')), rumo: mediaRumo(v('wind_direction_10m').filter(x => x != null)),
    uv: max(v('uv_index')), raio: v('weather_code').some(c => c >= 95), onda: null, periodo: null, porques: [],
  };
  const m = dados.por[p.id].m;
  if (m?.time) {
    const im = m.time.map((t, i) => [t, i]).filter(([t]) => t.startsWith(dia) && +t.slice(11, 13) >= ini && +t.slice(11, 13) <= 18).map(x => x[1]);
    r.onda = max(im.map(i => m.wave_height?.[i])); r.periodo = med(im.map(i => m.wave_period?.[i]));
  }
  let n = 100; const tira = (q, porque) => { n -= q; r.porques.push(porque); };
  if (r.raio) tira(70, 'risco de trovoada');
  if (r.prob >= 70 || r.chuva >= 5) tira(40, 'chuva provável'); else if (r.prob >= 40 || r.chuva >= 1) tira(18, 'pode chover');
  if (p.tipo === 'praia') {
    const dif = Math.abs(((r.rumo - p.face + 540) % 360) - 180); // 0 = vento vem do mar, de frente
    r.abrigada = dif > 100;
    const f = r.vento * (r.abrigada ? 0.6 : 1);
    if (f >= 30) tira(40, 'vento forte de frente'); else if (f >= 20) tira(20, 'vento moderado'); else if (r.abrigada && r.vento >= 12) r.porques.push('abrigada do vento');
    if (r.onda != null && p.exposta) {
      if (r.onda >= 2) tira(p.exposta === 2 ? 40 : 25, 'ondas grandes'); else if (r.onda >= 1.3) tira(p.exposta === 2 ? 20 : 10, 'mar mexido');
    }
    if (r.onda == null && p.exposta === 2) tira(31, 'sem dado de ondas, mar aberto');
    if (r.tempMax < 20) tira(20, 'frio para praia');
    if (/^Imprópria/.test(p.agua ?? '')) tira(45, 'água imprópria na última consulta');
  } else {
    if (r.chuvaAntes >= 10) tira(30, 'choveu bastante nas 24h anteriores, trilha molhada'); else if (r.chuvaAntes >= 3) tira(12, 'pode ter lama');
    if (r.tempMax >= 32) tira(25, 'muito calor'); else if (r.tempMax >= 29) tira(10, 'calor');
    if (r.rajada >= 55) tira(25, 'rajadas fortes');
    if (p.fechada) { n = 0; r.porques = ['trilha fechada']; }
  }
  if (r.uv >= 8) r.porques.push('UV muito alto');
  r.nota = Math.max(0, Math.min(100, Math.round(n)));
  r.sinal = r.nota >= 70 ? 'bom' : r.nota >= 45 ? 'atencao' : 'evite';
  if (!r.porques.length) r.porques.push('tempo firme e vento fraco');
  return r;
}
