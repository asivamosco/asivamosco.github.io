/* =========================================================
   Así Vamos · Estado de la Nación
   6 indicadores: número grande (último mes) + barras con línea de los últimos 5 meses.
   ========================================================= */

const N_PUNTOS = 5;        // meses mostrados
const RANGO_MIN = 0.10;    // la escala Y nunca muestra menos del 10 % del promedio

/* 'etiqueta' es el texto gris que va debajo del número grande (ajústalo aquí) */
const INDICADORES = [
  // --- Impacto cotidiano (datos reales en JSON) ---
  { id: 'Inflacion', archivo: 'inflacion_anual_dane.json',      campo: 'var_anual',      dec: 2, etiqueta: '% inflación anual' },
  // Desempleo (GEIH): generado por load_desempleo.py. TD nacional (serie original), redondeada como la publica el DANE y la reportan los medios.
  { id: 'Desempleo', archivo: 'desempleo_historico_dane.json', campo: 'tasa_desempleo', dec: 1, redondear: true, etiqueta: '% de desempleo' },
  { id: 'Seguridad', archivo: 'crimen_historico.json',         campo: 'indice',         dec: 1, etiqueta: 'índice' },

  // --- Ámbito nacional ---
  // Economía (ISE): generado por load_economia.py. Muestra el índice del ISE (serie original) tal como lo publica el DANE.
  { id: 'Economia', archivo: 'economia_historico.json', campo: 'indice', dec: 2, redondear: true, etiqueta: 'índice ISE' },
  // Narcotráfico: se pinta con renderizarNarco() desde detalle/data/detalle_narcotrafico.json
  { id: 'Terrorismo', archivo: 'terrorismo_historico.json', campo: 'valor', dec: 1, etiqueta: 'índice de hechos' }
];

document.addEventListener('DOMContentLoaded', () => {
  INDICADORES.forEach(cargarIndicador);
  cargarNarco();
});

/* ---------- Carga de datos ---------- */
function cargarIndicador(cfg) {
  fetch(`data/${cfg.archivo}?v=${Date.now()}`, { cache: 'no-store' })
    .then(res => res.json())
    .then(data => renderizarIndicador(cfg, data))
    .catch(err => console.error(`Error ${cfg.id}:`, err));
}

/* ---------- Utilidades ---------- */
function mesCapitalizado(m) {
  const str = String(m || '').trim();
  if (!str) return '--';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

/* Mes abreviado de 3 letras para el eje ('Mayo' -> 'May', 'septiembre' -> 'Sep') */
const MESES_CORTOS = { ene: 'Ene', feb: 'Feb', mar: 'Mar', abr: 'Abr', may: 'May', jun: 'Jun',
                       jul: 'Jul', ago: 'Ago', sep: 'Sep', oct: 'Oct', nov: 'Nov', dic: 'Dic' };
function mesCorto(m) {
  const k = String(m || '').trim().slice(0, 3).toLowerCase();
  return MESES_CORTOS[k] || mesCapitalizado(m).slice(0, 3);
}

/* Por defecto: truncamiento estricto a 'dec' decimales sin redondear.
   Con redondear = true (ej. Economía y Desempleo, que replican la cifra publicada por el DANE) se redondea. */
function fmt(v, dec, redondear = false) {
  const factor = Math.pow(10, dec);
  let s = redondear ? v.toFixed(dec) : (Math.trunc(v * factor) / factor).toFixed(dec);
  if (Number(s) === 0) s = s.replace('-', '');   // evita '-0.00'
  if (dec === 0) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
  return s;
}

/* ---------- Gráfica: barras + línea con el valor sobre cada punto ---------- */
function grafico(vals, meses, dec, redondear) {
  const W = 200, H = 96, yTop = 24, yBase = 76, yMes = 90, bw = 24;
  const cx = i => 22 + i * 39;               // centros de las 5 barras (margen de 10 a cada lado)

  /* Escala común para barras y línea. Rango mínimo del 10 % del promedio (para no exagerar variaciones mínimas).
     La base de las barras es 0 cuando la variación es grande; si es pequeña se sube para que las barras no queden iguales. */
  const prom = vals.reduce((a, b) => a + b, 0) / vals.length;
  let min = Math.min(...vals), max = Math.max(...vals);
  if (max - min < Math.abs(prom) * RANGO_MIN) {
    const c = (max + min) / 2, h = Math.abs(prom) * RANGO_MIN / 2;
    min = c - h; max = c + h;
  }
  let base = min - (max - min) * 0.8;
  if (min >= 0) base = Math.max(0, base);
  const span = (max - base) || 1;
  const y = v => yBase - (v - base) / span * (yBase - yTop);

  const f = n => n.toFixed(1);
  const ult = vals.length - 1;
  const pts = vals.map((v, i) => [cx(i), y(v)]);

  const barras = pts.map((p, i) =>
    `<rect class="g-bar${i === ult ? ' g-last' : ''}" x="${f(p[0] - bw / 2)}" y="${f(p[1])}" width="${bw}" height="${f(yBase - p[1])}" rx="1.5"/>`).join('');
  const linea = `<polyline class="g-ln" points="${pts.map(p => f(p[0]) + ',' + f(p[1])).join(' ')}"/>`;
  const puntos = pts.map((p, i) =>
    `<circle class="g-pt${i === ult ? ' g-last' : ''}" cx="${f(p[0])}" cy="${f(p[1])}" r="${i === ult ? 4.2 : 3.2}"/>`).join('');
  const valores = pts.map((p, i) =>
    `<text class="g-v" x="${f(p[0])}" y="${f(p[1] - 8)}">${fmt(vals[i], dec, redondear)}</text>`).join('');
  const etiquetas = pts.map((p, i) =>
    `<text class="g-m${i === ult ? ' g-last' : ''}" x="${f(p[0])}" y="${yMes}">${mesCorto(meses[i])}</text>`).join('');

  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">` +
         `${barras}<line class="g-eje" x1="4" x2="196" y1="${yBase}" y2="${yBase}"/>${linea}${puntos}${valores}${etiquetas}</svg>`;
}

/* Pinta una card: número grande (último valor), etiqueta y gráfica */
function pintarCard(id, vals, meses, dec, redondear, etiqueta) {
  const $ = pref => document.getElementById(pref + id);
  const sp = $('spark');
  if (sp) sp.innerHTML = grafico(vals, meses, dec, redondear);

  const ultimo = fmt(vals[vals.length - 1], dec, redondear);
  const big = $('big');
  if (big) big.textContent = ultimo;
  const un = $('unit');
  if (un) un.textContent = etiqueta || '';
  return ultimo;
}

/* ---------- Render de una tarjeta ---------- */
function renderizarIndicador(cfg, data) {
  if (!Array.isArray(data) || data.length < 3) return;

  const serie = data.slice(-N_PUNTOS)
    .map(r => ({ mes: r.mes, v: parseFloat(r[cfg.campo]) / (cfg.escala || 1) }))
    .filter(r => !isNaN(r.v));
  if (serie.length < 3) return;

  const ultimo = pintarCard(cfg.id, serie.map(r => r.v), serie.map(r => r.mes), cfg.dec, cfg.redondear, cfg.etiqueta);

  const card = document.getElementById(`card${cfg.id}`);
  if (card) {
    const titulo = card.querySelector('h2').innerText;
    card.setAttribute('aria-label', `${titulo}: último valor ${ultimo} ${cfg.etiqueta || ''}`.trim());
  }
}

/* =========================================================
   Narcotráfico: card con la serie de Cocaína
   Lee detalle/data/detalle_narcotrafico.json (el mismo del detalle,
   así la card y la página interna nunca se contradicen).
   ========================================================= */
const NARCO = {
  archivo: 'detalle/data/detalle_narcotrafico.json',
  principal: { codigo: 'cocaina', etiqueta: 'Incautación Cocaína', unidad: 'Toneladas incautadas' }
};

function cargarNarco() {
  if (!document.getElementById('sparkNarco')) return;
  fetch(`${NARCO.archivo}?v=${Date.now()}`, { cache: 'no-store' })
    .then(res => res.json())
    .then(renderizarNarco)
    .catch(err => console.error('Error Narco:', err));
}

const txtTon = v => fmt(v, 1, true) + ' t';   // toneladas con 1 decimal
const textoPct = pct => (pct > 0 ? '+' : '') + fmt(pct, 1, true) + ' %';

function renderizarNarco(data) {
  const items = data && data.dimensiones && data.dimensiones.componentes && data.dimensiones.componentes.items;
  if (!Array.isArray(items) || !document.getElementById('sparkNarco')) return;

  const pri = items.find(x => x.codigo === NARCO.principal.codigo);
  if (!pri) return;
  const serie = (pri.serie_12m || []).slice(-N_PUNTOS)
    .map(r => ({ mes: r.mes, v: parseFloat(r.valor) }))
    .filter(r => !isNaN(r.v));
  if (serie.length < 3) return;

  const vals = serie.map(r => r.v);
  pintarCard('Narco', vals, serie.map(r => r.mes), 1, true, NARCO.principal.unidad);

  const pct = parseFloat(pri.var_ref_pct);
  const resumen = `${NARCO.principal.etiqueta} ${txtTon(vals[vals.length - 1])}` + (isNaN(pct) ? '' : ` (${textoPct(pct)} vs. promedio 12 meses)`);
  const card = document.getElementById('cardNarco');
  if (card) card.setAttribute('aria-label', `Narcotráfico${data.periodo && data.periodo.etiqueta ? ' (' + data.periodo.etiqueta + ')' : ''}: ${resumen}`);
}

/* =========================================================
   Publicidad: 1 solo espacio (lee ads.json)
   ========================================================= */
(function () {
  const MOVIL = '(max-width:767px), (max-width:850px) and (orientation:portrait)';

  document.addEventListener('DOMContentLoaded', () => {
    const wrap = document.getElementById('adWrap');
    const cont = document.getElementById('adA');
    if (!wrap || !cont) return;

    fetch(`data/ads.json?v=${Date.now()}`, { cache: 'no-store' })
      .then(res => res.json())
      .then(cfg => {
        const a = cfg.anuncio || (cfg.espacio1 && cfg.espacio1[0]);
        if (!a || !a.desktop) { wrap.hidden = true; return; }
        cont.replaceChildren(crearAnuncio(a));
        cont.hidden = false;
        wrap.hidden = false;
      })
      .catch(err => console.error('Error publicidad:', err));
  });

  function crearAnuncio(a) {
    const pic = document.createElement('picture');
    if (a.mobile) {
      const src = document.createElement('source');
      src.media = MOVIL;
      src.srcset = a.mobile;
      pic.appendChild(src);
    }
    const img = document.createElement('img');
    img.src = a.desktop;
    img.alt = a.alt || 'Publicidad';
    img.decoding = 'async';
    pic.appendChild(img);

    if (!a.enlace) return pic;
    const link = document.createElement('a');
    link.href = a.enlace;
    link.target = '_blank';
    link.rel = 'sponsored noopener';
    link.appendChild(pic);
    return link;
  }
})();
