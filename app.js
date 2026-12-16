/* =========================================================
   Así Vamos · Estado de la Nación
   6 indicadores (todos leen sus 5 meses del JSON de detalle correspondiente). Cada card muestra la PENDIENTE MENSUAL de los últimos 5 meses (pendiente de Theil-Sen: mediana de las pendientes entre todos los pares de meses), en % por mes respecto al promedio del tramo:
   etiqueta "Tendencia", número grande con signo, % y flecha, rango de meses "<MesIni>–<MesFin>", y en la gráfica (barras + línea con el valor
   de cada mes) una flecha ▲/▼ bajo cada mes (frente al mes anterior). Con el interruptor DESCRIPCIÓN activo, cada card muestra
   además una frase corta y neutral con el movimiento de sus 5 meses (hoy el interruptor ya no la activa: ahora es INTERANUAL).
   INTERANUAL (solo Narco por ahora): con el interruptor activo, la card cambia la tendencia por la ventana móvil de 5 meses de cada año
   (serie_anios del JSON de detalle): intervalo (p. ej. Jun–Oct) en lugar de la cifra grande, barras grises por año con su valor,
   una línea sobre las barras (como en Tendencia) donde cada tramo va en verde/rojo según si ese año subió o bajó frente al anterior
   (mismo criterio bajaEsBuena de la card; color base si no cambió), y bajo cada año la variación vs. el mismo periodo del año anterior en verde/rojo.
   ========================================================= */

const N_PUNTOS = 5;        // meses mostrados
const RANGO_MIN = 0.10;    // la escala Y nunca muestra menos del 10 % del promedio

/* Por indicador:
   dec         decimales de los valores que se ven en la gráfica
   decPend     decimales de la pendiente (cifra grande)
   unidad      solo va en el aria-label ("<unidad> por mes"); con pct: true es '%'
   pct         true: la pendiente se expresa en % por mes (pendiente / promedio de los 5 meses x 100) en vez de en la unidad de la serie; hoy lo usan los 6 indicadores
   bajaEsBuena true: que baje es mejora (verde --ok); false: que suba es mejora; sin definir: la cifra y las flechas quedan sin color de mejora/deterioro
   sufijo      (opcional) va pegado a los valores de la frase descriptiva (ej. ' %', ' t')
   detalle     ruta del JSON de detalle del que salen los 5 meses (los 6 indicadores lo usan)
   serie       (opcional) función que, dado el JSON de detalle, devuelve el arreglo de 12 meses; por defecto serie.doce_meses
   archivo     (opcional) JSON de respaldo en data/ si el detalle no está disponible; Narcotráfico ya no lo tiene */
const INDICADORES = [
  // --- Impacto cotidiano (datos reales en JSON) ---
  // Los 5 meses salen de serie.doce_meses del detalle (si no está, se usa el archivo de 'archivo').
  { id: 'Inflacion', archivo: 'inflacion_anual_dane.json',      campo: 'var_anual',      dec: 2, decPend: 2, unidad: '%', pct: true, bajaEsBuena: true, sufijo: ' %',
    detalle: 'detalle/data/detalle_inflacion.json' },
  // Desempleo (GEIH): generado por load_desempleo.py. TD nacional (serie original), redondeada como la publica el DANE y la reportan los medios.
  { id: 'Desempleo', archivo: 'desempleo_historico_dane.json', campo: 'tasa_desempleo', dec: 1, decPend: 2, unidad: '%', pct: true, bajaEsBuena: true, sufijo: ' %', redondear: true,
    detalle: 'detalle/data/detalle_desempleo.json' },
  // Criminalidad: índice de criminalidad (hero.indice) en serie.doce_meses[].valor de detalle_crimen.json.
  { id: 'Seguridad', archivo: 'crimen_historico.json',         campo: 'indice',         dec: 1, decPend: 2, unidad: '%', pct: true, bajaEsBuena: true,
    detalle: 'detalle/data/detalle_crimen.json' },

  // --- Ámbito nacional ---
  // Economía (ISE): generado por load_economia.py. Muestra el índice del ISE (serie original) tal como lo publica el DANE.
  // Los 5 meses salen del campo 'indice' de serie.doce_meses (ahí 'valor' es la variación anual).
  { id: 'Economia', archivo: 'economia_historico.json', campo: 'indice', dec: 2, decPend: 2, unidad: '%', pct: true, bajaEsBuena: false, redondear: true,
    detalle: 'detalle/data/detalle_economia.json', detalleCampo: 'indice' },
  // Terrorismo: solo los hechos de terrorismo (componente 'T' de detalle_terrorismo.json, su serie_12m[].valor), no el total combinado
  // con Fuerza Pública y Masacres. Si el detalle falla, se usa el histórico de siempre.
  { id: 'Terrorismo', archivo: 'terrorismo_historico.json', campo: 'valor', dec: 0, decPend: 2, unidad: '%', pct: true, bajaEsBuena: true,
    detalle: 'detalle/data/detalle_terrorismo.json',
    serie: d => {
      const items = d && d.dimensiones && d.dimensiones.componentes && d.dimensiones.componentes.items;
      const t = Array.isArray(items) && items.find(x => x.codigo === 'T');
      return t && t.serie_12m;
    } },

  // Narcotráfico (card "Incautación Cocaína"): toneladas de cocaína, serie_12m del componente 'cocaina' de detalle_narcotrafico.json.
  // bajaEsBuena: false: más incautación de cocaína es mejora, menos es deterioro. Sin archivo de respaldo.
  { id: 'Narco', campo: 'valor', dec: 1, decPend: 1, unidad: '%', pct: true, bajaEsBuena: false, sufijo: ' t', redondear: true,
    detalle: 'detalle/data/detalle_narcotrafico.json',
    serie: d => {
      const items = d && d.dimensiones && d.dimensiones.componentes && d.dimensiones.componentes.items;
      const coc = Array.isArray(items) && items.find(x => x.codigo === 'cocaina');
      return coc && coc.serie_12m;
    },
    // Vista INTERANUAL: ventana móvil de 5 meses por año (serie_anios del mismo componente)
    interanual: d => {
      const items = d && d.dimensiones && d.dimensiones.componentes && d.dimensiones.componentes.items;
      const coc = Array.isArray(items) && items.find(x => x.codigo === 'cocaina');
      return coc && coc.serie_anios;
    } }
];

document.addEventListener('DOMContentLoaded', () => {
  INDICADORES.forEach(cargarIndicador);
});

/* ---------- Carga de datos ---------- */
function cargarIndicador(cfg) {
  const legado = () => !cfg.archivo ? Promise.reject(new Error('sin detalle ni archivo de respaldo'))
    : fetch(`data/${cfg.archivo}?v=${Date.now()}`, { cache: 'no-store' })
        .then(res => res.json())
        .then(data => listo(cfg, data));
  if (!cfg.detalle) return legado().catch(err => console.error(`Error ${cfg.id}:`, err));
  fetch(`${cfg.detalle}?v=${Date.now()}`, { cache: 'no-store' })
    .then(res => res.json())
    .then(d => {
      if (cfg.interanual) { try { pintarInteranual(cfg, cfg.interanual(d)); } catch (e) { console.error(`Interanual ${cfg.id}:`, e); } }
      const doce = cfg.serie ? cfg.serie(d) : d && d.serie && d.serie.doce_meses;
      if (!Array.isArray(doce) || doce.length < 3) throw new Error('sin serie de 12 meses');
      listo(cfg, doce.map(r => ({ mes: r.mes, anio: r.anio, [cfg.campo]: r[cfg.detalleCampo || 'valor'] })));
    })
    .catch(() => legado().catch(err => console.error(`Error ${cfg.id}:`, err)));   // detalle ausente: archivo de siempre
}

function listo(cfg, filas) {
  renderizarIndicador(cfg, filas);
}

/* ---------- Vista INTERANUAL (interruptor del header) ---------- */
/* Barras grises (base 0) de la ventana móvil de cada año con una línea sobre sus puntas: cada tramo toma el color de si ese año subió o bajó
   frente al anterior (verde mejora / rojo deterioro según bajaEsBuena; color base azul oscuro si no cambió o no hay criterio). Valor sobre la barra, año debajo y,
   más abajo, la variación vs. el mismo periodo del año anterior (var_anual_pct) en verde/rojo. Mismo lienzo (200 x 98) que la gráfica de tendencia. */
function graficoInteranual(items, dec, bajaEsBuena) {
  const W = 200, H = 98, yTop = 22, yBase = 70, yMes = 83, yFl = 95, bw = 24;
  const off = 5 - items.length;                       // si hay menos de 5 ventanas, quedan pegadas a la derecha (la última, abajo a la derecha)
  const cx = i => 22 + (i + off) * 39;
  const mx = Math.max(...items.map(p => p.valor)) || 1;
  const y = v => yBase - v / mx * (yBase - yTop);
  const f = n => n.toFixed(1), ult = items.length - 1;
  const barras = items.map((p, i) => `<rect class="g-bar" x="${f(cx(i) - bw / 2)}" y="${f(y(p.valor))}" width="${bw}" height="${f(yBase - y(p.valor))}" rx="1.5"/>`).join('');
  // Línea sobre las puntas de las barras: un tramo por par de años, con el color de su sentido (mismos colores de la línea de Tendencia)
  const COL = { ok: '#2E7D67', mal: '#9E3B33' };
  const pts = items.map((p, i) => [cx(i), y(p.valor)]);
  const claseTramo = i => i === 0 ? '' : claseSentido(sentido(visto(items[i].valor, dec, true) - visto(items[i - 1].valor, dec, true), dec), bajaEsBuena);
  const tramos = pts.slice(1).map((p, k) => {
    const i = k + 1, c = COL[claseTramo(i)];
    return `<line class="g-ln"${c ? ` style="stroke:${c}"` : ''} x1="${f(pts[i - 1][0])}" y1="${f(pts[i - 1][1])}" x2="${f(p[0])}" y2="${f(p[1])}"/>`;
  }).join('');
  // Cada punto lleva el color del tramo que llega a él (el primero, sin tramo, queda con el color base); el último va relleno
  const puntos = pts.map((p, i) => {
    const c = COL[claseTramo(i)];
    return `<circle class="g-pt${i === ult ? ' g-last' : ''}"${c ? ` style="stroke:${c}${i === ult ? ';fill:' + c : ''}"` : ''} cx="${f(p[0])}" cy="${f(p[1])}" r="${i === ult ? 4.2 : 3.2}"/>`;
  }).join('');
  const valores = items.map((p, i) => `<text class="g-v" x="${f(cx(i))}" y="${f(y(p.valor) - 8)}">${fmt(p.valor, dec, true)}</text>`).join('');
  const anios = items.map((p, i) => `<text class="g-m${i === ult ? ' g-last' : ''}" x="${f(cx(i))}" y="${yMes}">${p.anio}</text>`).join('');
  const vars = items.map((p, i) => {
    const v = p.var_anual_pct;
    if (v == null || isNaN(v)) return `<text class="g-pc nu" x="${f(cx(i))}" y="${yFl}">–</text>`;
    const s = sentido(v, 1);
    return `<text class="g-pc ${claseSentido(s, bajaEsBuena) || 'nu'}" x="${f(cx(i))}" y="${yFl}">${s > 0 ? '+' : s < 0 ? '-' : ''}${fmt(Math.abs(v), 1, true)}%</text>`;
  }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">` +
         `${barras}<line class="g-eje" x1="4" x2="196" y1="${yBase}" y2="${yBase}"/>${tramos}${puntos}${valores}${anios}${vars}</svg>`;
}

/* Rellena la vista INTERANUAL de una card; solo marca la card (has-inter) si hay al menos 2 ventanas válidas: si no, el interruptor no la cambia */
function pintarInteranual(cfg, anios) {
  const items = (Array.isArray(anios) ? anios : []).filter(p => p && typeof p.valor === 'number' && !isNaN(p.valor) && p.anio != null).slice(-5);
  if (items.length < 2) return;
  const $ = pref => document.getElementById(pref + cfg.id);
  const sp = $('sparkInt'), big = $('bigInt'), card = document.getElementById(`card${cfg.id}`);
  if (!sp || !big || !card) return;
  sp.innerHTML = graficoInteranual(items, cfg.dec, cfg.bajaEsBuena);
  // Intervalo de análisis sin años (también si cruza de año: 'Oct 25–Feb 26' -> 'Oct–Feb')
  const ult = items[items.length - 1];
  big.textContent = String(ult.rango || ult.mes || '').replace(/\s+\d{2}\b/g, '');
  card.classList.add('has-inter');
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

/* Escala Y común de barras y línea (la usa la gráfica de 5 meses) */
function escalaY(vals, yTop, yBase) {
  const prom = vals.reduce((a, b) => a + b, 0) / vals.length;
  let min = Math.min(...vals), max = Math.max(...vals);
  if (max - min < Math.abs(prom) * RANGO_MIN) {
    const c = (max + min) / 2, h = Math.abs(prom) * RANGO_MIN / 2;
    min = c - h; max = c + h;
  }
  let base = min - (max - min) * 0.8;
  if (min >= 0) base = Math.max(0, base);
  const span = (max - base) || 1;
  return v => yBase - (v - base) / span * (yBase - yTop);
}

/* ---------- Pendiente de los últimos meses ---------- */
/* El valor tal como se ve en la gráfica (truncado o redondeado a 'dec'): así la pendiente respalda al 100 % lo que se lee en pantalla */
const visto = (v, dec, redondear) => {
  const f = Math.pow(10, dec);
  return redondear ? Number(v.toFixed(dec)) : Math.trunc(v * f) / f;
};

/* Pendiente de Theil-Sen sobre los n meses (x = 0..n-1): mediana de las pendientes (v[j]−v[i])/(j−i) de todos los pares i<j.
   Es la cifra grande (no se dibuja); resiste mejor un mes atípico que los mínimos cuadrados. ym = promedio de los valores vistos. */
function tendencia(vals, dec, redondear) {
  const v = vals.map(x => visto(x, dec, redondear)), n = v.length, ym = v.reduce((a, b) => a + b, 0) / n;
  const pend = [];
  for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) pend.push((v[j] - v[i]) / (j - i));
  const ord = pend.sort((a, b) => a - b), k = ord.length;
  const m = k === 0 ? 0 : (k % 2 ? ord[Math.floor(k / 2)] : (ord[k / 2 - 1] + ord[k / 2]) / 2);
  return { m, ym };
}

/* Sentido de un cambio d con 'dec' decimales: 1 sube, -1 baja, 0 sin cambio visible */
const sentido = (d, dec) => Math.abs(d) < Math.pow(10, -dec) / 2 ? 0 : (d > 0 ? 1 : -1);
/* Color: 'ok' si va en el buen sentido, 'mal' si no; '' si no hay cambio o el indicador no define qué es bueno */
const claseSentido = (s, bajaEsBuena) => (s === 0 || typeof bajaEsBuena !== 'boolean') ? '' : ((s < 0) === bajaEsBuena ? 'ok' : 'mal');

/* ---------- Gráfica: barras + línea con el valor sobre cada punto + flecha bajo cada mes ---------- */
/* previo: valor del mes anterior al primero de la gráfica (null si no hay) para la flecha del primer mes */
function grafico(vals, meses, dec, redondear, previo, bajaEsBuena, tono) {
  const W = 200, H = 98, yTop = 22, yBase = 70, yMes = 83, yFl = 95, bw = 24;
  const cx = i => 22 + i * 39;               // centros de las 5 barras (margen de 10 a cada lado)

  /* Escala común para barras y línea. Rango mínimo del 10 % del promedio (para no exagerar variaciones mínimas).
     La base de las barras es 0 cuando la variación es grande; si es pequeña se sube para que las barras no queden iguales. */
  const y = escalaY(vals, yTop, yBase);

  const f = n => n.toFixed(1);
  const ult = vals.length - 1;
  const pts = vals.map((v, i) => [cx(i), y(v)]);

  const barras = pts.map((p, i) =>
    `<rect class="g-bar" x="${f(p[0] - bw / 2)}" y="${f(p[1])}" width="${bw}" height="${f(yBase - p[1])}" rx="1.5"/>`).join('');
  // Color de línea y puntos = color de la cifra principal (verde mejora, rojo deterioro); sin estado definido se queda el color base del CSS
  const col = tono === 'ok' ? '#2E7D67' : tono === 'mal' ? '#9E3B33' : '';
  const stL = col ? ` style="stroke:${col}"` : '';
  const linea = `<polyline class="g-ln"${stL} points="${pts.map(p => f(p[0]) + ',' + f(p[1])).join(' ')}"/>`;
  const puntos = pts.map((p, i) =>
    `<circle class="g-pt${i === ult ? ' g-last' : ''}"${col ? ` style="stroke:${col}${i === ult ? ';fill:' + col : ''}"` : ''} cx="${f(p[0])}" cy="${f(p[1])}" r="${i === ult ? 4.2 : 3.2}"/>`).join('');
  const valores = pts.map((p, i) =>
    `<text class="g-v" x="${f(p[0])}" y="${f(p[1] - 8)}">${fmt(vals[i], dec, redondear)}</text>`).join('');
  const etiquetas = pts.map((p, i) =>
    `<text class="g-m${i === ult ? ' g-last' : ''}" x="${f(p[0])}" y="${yMes}">${mesCorto(meses[i])}</text>`).join('');
  // Flecha bajo cada mes: ▲ si ese mes quedó por encima del mes anterior, ▼ si por debajo (con los valores que se ven); '–' si no cambió o no hay mes anterior
  const flechas = vals.map((v, i) => {
    const ant = i === 0 ? previo : vals[i - 1];
    const s = ant == null ? 0 : sentido(visto(v, dec, redondear) - visto(ant, dec, redondear), dec);
    return `<text class="g-ar ${claseSentido(s, bajaEsBuena) || 'nu'}" x="${f(cx(i))}" y="${yFl}">${s > 0 ? '▲' : s < 0 ? '▼' : '–'}</text>`;
  }).join('');

  return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">` +
         `${barras}<line class="g-eje" x1="4" x2="196" y1="${yBase}" y2="${yBase}"/>${linea}${puntos}${valores}${etiquetas}${flechas}</svg>`;
}

/* Frase corta, objetiva y neutral del tramo de 5 meses: primer y último valor y cuántos meses subió o bajó (mismos criterios que las flechas) */
function descripcion(vals, meses, dec, redondear, sufijo) {
  const n = vals.length, v = vals.map(x => visto(x, dec, redondear));
  let up = 0, dn = 0, eq = 0;
  for (let i = 1; i < n; i++) {
    const s = sentido(v[i] - v[i - 1], dec);
    if (s > 0) up++; else if (s < 0) dn++; else eq++;
  }
  const m = k => k === 1 ? 'mes' : 'meses';
  return `De ${fmt(vals[0], dec, redondear)}${sufijo} (${mesCorto(meses[0])}) a ${fmt(vals[n - 1], dec, redondear)}${sufijo} (${mesCorto(meses[n - 1])}): ` +
         `${up} ${m(up)} en ascenso, ${dn} en descenso` + (eq ? `, ${eq} sin cambio` : '') + '.';
}

/* Pinta una card: pendiente mensual (cifra grande con signo y flecha), rango de meses y gráfica. o = { decPend, unidad, pct, bajaEsBuena, sufijo, previo } */
function pintarCard(id, vals, meses, dec, redondear, o) {
  const $ = pref => document.getElementById(pref + id);
  const n = vals.length, t = tendencia(vals, dec, redondear);
  const d = o.pct ? (t.ym ? t.m / Math.abs(t.ym) * 100 : 0) : t.m;   // % por mes: pendiente relativa al promedio de los meses
  const txt = Math.abs(d).toFixed(o.decPend), r = Number(txt) * (d < 0 ? -1 : 1);
  const s = sentido(r, o.decPend);
  const cifra = (s > 0 ? '+' : s < 0 ? '-' : '') + txt;
  const flecha = s > 0 ? '↗' : s < 0 ? '↘' : '→';

  // Tono de la tendencia de la card: 'ok' (mejora, verde), 'mal' (deterioro, rojo) o '' (sin estado definido)
  const cc = claseSentido(s, o.bajaEsBuena);

  const sp = $('spark');
  if (sp) sp.innerHTML = grafico(vals, meses, dec, redondear, o.previo, o.bajaEsBuena, cc);

  // Frase descriptiva (visible solo con el interruptor DESCRIPCIÓN activo)
  const ds = $('desc');
  if (ds) ds.textContent = descripcion(vals, meses, dec, redondear, o.sufijo || '');

  const big = $('big');
  if (big) {
    // Se muestra el sentido de la tendencia (no la cifra) para no confundirla con el último valor reportado por los medios
    const sentidoTxt = cc === 'ok' ? 'Mejora' : cc === 'mal' ? 'Empeora' : s > 0 ? 'En Ascenso' : s < 0 ? 'En Descenso' : 'Estable';
    big.innerHTML = `${sentidoTxt}<span class="big-ar" aria-hidden="true">${flecha}</span>`;
    big.classList.add('big-txt');
    big.classList.remove('ok', 'mal');
    if (cc) big.classList.add(cc);
  }
  // Rango de meses de la gráfica (primer–último), debajo de la cifra grande
  const rango = `${mesCorto(meses[0])}–${mesCorto(meses[n - 1])}`;
  const rg = $('rango');
  if (rg) rg.textContent = rango;
  return { cifra, unidad: `${o.unidad} por mes`, rango, n };
}

/* Texto para lectores de pantalla de una card */
function resumenCard(r, vals, dec, redondear) {
  return `Tendencia mensual (${r.rango}): ${r.cifra} ${r.unidad}; último valor ${fmt(vals[vals.length - 1], dec, redondear)}`;
}

/* ---------- Render de una tarjeta ---------- */
function renderizarIndicador(cfg, data) {
  if (!Array.isArray(data) || data.length < 3) return;

  const filas = data.map(r => ({ mes: r.mes, v: parseFloat(r[cfg.campo]) / (cfg.escala || 1) }));
  const ventana = filas.slice(-N_PUNTOS);
  const serie = ventana.filter(r => !isNaN(r.v));
  if (serie.length < 3) return;
  // Mes anterior al primero de la gráfica (para su flecha); solo si los 5 meses están completos
  const ant = filas.length > N_PUNTOS ? filas[filas.length - N_PUNTOS - 1].v : NaN;
  const previo = serie.length === ventana.length && !isNaN(ant) ? ant : null;

  const vals = serie.map(r => r.v);
  const r = pintarCard(cfg.id, vals, serie.map(r => r.mes), cfg.dec, cfg.redondear,
    { decPend: cfg.decPend, unidad: cfg.unidad, pct: cfg.pct, bajaEsBuena: cfg.bajaEsBuena, sufijo: cfg.sufijo, previo });

  const card = document.getElementById(`card${cfg.id}`);
  if (card) {
    const titulo = card.querySelector('h2').innerText;
    card.setAttribute('aria-label', `${titulo}: ${resumenCard(r, vals, cfg.dec, cfg.redondear)}`);
  }
}

/* =========================================================
   Publicidad: 1 solo espacio en el HEADER, a la derecha del logo (lee ads.json). Tamaños estándar IAB: escritorio/tablet 468x60 (a@2x 936x120), móvil 234x60 (a@2x 468x120)
   ========================================================= */
(function () {
  const MOVIL = '(max-width:600px)';   // mismo corte que el CSS del header: <=600 px usa el banner móvil 234x60; arriba, el 468x60

  document.addEventListener('DOMContentLoaded', () => {
    const wrap = document.getElementById('adWrap');
    const cont = document.getElementById('adA');
    if (!wrap || !cont) return;

    fetch(`ads.json?v=${Date.now()}`, { cache: 'no-store' })
      .then(res => res.json())
      .then(cfg => {
        const a = cfg.anuncio || (cfg.espacio1 && cfg.espacio1[0]);
        if (!a || !a.desktop) { wrap.hidden = true; return; }
        const pintar = () => cont.replaceChildren(crearAnuncio(a));
        pintar();
        cont.hidden = false;
        wrap.hidden = false;
        const mq = window.matchMedia(MOVIL);
        (mq.addEventListener ? mq.addEventListener('change', pintar) : mq.addListener(pintar));
      })
      .catch(err => console.error('Error publicidad:', err));
  });

  /* Acepta imagen (png/jpg/gif/webp/svg) o video (mp4/webm): el video corre solo, sin sonido y en bucle */
  const ES_VIDEO = u => /\.(mp4|webm)(\?|$)/i.test(u || '');

  function crearAnuncio(a) {
    const mq = window.matchMedia(MOVIL);
    const src = (mq.matches && a.mobile) ? a.mobile : a.desktop;
    let media;
    if (ES_VIDEO(src)) {
      media = document.createElement('video');
      media.src = src;
      media.autoplay = true; media.loop = true; media.muted = true; media.defaultMuted = true;
      media.playsInline = true; media.setAttribute('playsinline', ''); media.preload = 'auto';
      media.setAttribute('aria-label', a.alt || 'Publicidad');
      media.addEventListener('canplay', () => { const p = media.play(); if (p && p.catch) p.catch(() => {}); });
    } else {
      const pic = document.createElement('picture');
      if (a.mobile) {
        const s = document.createElement('source');
        s.media = MOVIL;
        s.srcset = a.mobile;
        pic.appendChild(s);
      }
      const img = document.createElement('img');
      img.src = a.desktop;
      img.alt = a.alt || 'Publicidad';
      img.decoding = 'async';
      pic.appendChild(img);
      media = pic;
    }

    if (!a.enlace) return media;
    const link = document.createElement('a');
    link.href = a.enlace;
    if (!/^mailto:/i.test(a.enlace)) link.target = '_blank';   // un mailto abre el correo, no una pestaña
    link.rel = 'sponsored noopener';
    link.appendChild(media);
    return link;
  }
})();
