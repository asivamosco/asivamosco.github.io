/* Así Vamos · motor compartido (carrusel, pestañas, listas, Top, Destacados, gráficas).
   Cada indicador solo aporta una configuración: AV.init({...}). Ver inflacion.html y desempleo.html. */
(function () {
const $ = s => document.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const fmt = (n, d = 2) => n == null ? '—' : Number(n).toLocaleString('es-CO', {minimumFractionDigits: d, maximumFractionDigits: d});
const sg = (n, d = 2) => n == null ? '—' : (n > 0 ? '+' : n < 0 ? '−' : '') + fmt(Math.abs(n), d);
// Subir es lo malo (gris, 'up') y bajar lo bueno (ámbar, 'dn'); los colores se definen en :root
const cls = n => n == null || Math.abs(n) < 0.005 ? '' : n > 0 ? 'up' : 'dn';
const flecha = n => n == null || Math.abs(n) < 0.005 ? '■' : n > 0 ? '▲' : '▼';
const nm = s => String(s ?? '').replace(/\b(?!La Guajira\b)(Y|De|Del|La|El|Los|Las|Para|Por|En|Con|A|O)\b/g, (m, _, o) => o ? m.toLowerCase() : m);   // (?!La Guajira): el departamento conserva su artículo en mayúscula (v4.19: sale a mitad de oración)
const vp = (l, v, t) => `<div><span class="mute">${l}</span><b class="${cls(v)}">${flecha(v)} ${t}</b></div>`;
const MOV = matchMedia('(max-width:600px)');
let renderCb = null;

// Celular: el select va invisible sobre un título que muestra completo el valor elegido
function selTitle() {
  const sl = document.getElementById('selLista'), t = document.getElementById('selT');
  if (sl && t) t.textContent = sl.selectedOptions[0] ? sl.selectedOptions[0].textContent : '';
}
document.addEventListener('change', e => { if (e.target.id === 'selLista') selTitle(); });

// Carrusel de fichas (celular): flechas con el título de la ficha anterior y la próxima, más puntos
const dosPaso = d => d.firstElementChild.offsetWidth + 12;
const carFichas = c => [...c.children].filter(x => getComputedStyle(x).display !== 'none');
function carNav(forzar) {
  const c = $('.car'), n = $('#cnav'); if (!c || !n) return;
  const f = carFichas(c), i = Math.max(0, Math.min(f.length - 1, Math.round(c.scrollLeft / dosPaso(c))));
  const clave = f.map(x => x.dataset.lbl).join('|') + '#' + i;
  if (!forzar && n.dataset.k === clave) return;
  n.dataset.k = clave;
  const a = f[i - 1], b = f[i + 1];
  n.innerHTML = `<button type="button" data-cdir="-1"${a ? '' : ' disabled'} aria-label="Anterior">${a ? '‹ ' + esc(a.dataset.lbl) : ''}</button>
    <span class="cd" aria-hidden="true">${f.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span>
    <button type="button" data-cdir="1"${b ? '' : ' disabled'} aria-label="Siguiente">${b ? esc(b.dataset.lbl) + ' ›' : ''}</button>`;
}
document.addEventListener('scroll', e => { if (e.target.classList && e.target.classList.contains('car')) carNav(); }, true);
document.addEventListener('click', e => {
  const b = e.target.closest('.cnav button'); if (!b || b.disabled) return;
  const c = $('.car'); if (!c) return;
  const f = carFichas(c), i = Math.round(c.scrollLeft / dosPaso(c)), j = Math.max(0, Math.min(f.length - 1, i + Number(b.dataset.cdir)));
  c.scrollTo({left: j * dosPaso(c), behavior: 'smooth'});
});
MOV.addEventListener('change', () => { if (renderCb) renderCb(); });

function init(cfg) {
  const IND = new URLSearchParams(location.search).get('ind') || cfg.ind, URL_JSON = `data/detalle_${IND}.json`;
  const dims = cfg.dims, G = cfg.g, K = Object.keys(dims);
  const esNac = cfg.esNac || (() => false), esVarMes = cfg.esVarMes || (() => false);
  let D, st = {vista: cfg.vista0 || 'gen', g: null, sel: {}, htab: 'ent'};   // cfg.vista0 (opcional): vista inicial, p. ej. 'comp' cuando no hay Total
  const items = v => ((D.dimensiones || {})[dims[v].k] || {}).items || [];
  // dims[v].orden (opcional): lista de códigos que fija el orden de los elementos (p. ej. ['cocaina','base_coca','laboratorios']); el resto va después, con dims[v].ord
  const ord = v => { const c = dims[v], its = c.filtro ? items(v).filter(c.filtro) : items(v);   // dims[v].filtro (opcional): oculta del selector los elementos que no lo cumplen
    if (c.orden) { const f = c.orden.map(k => its.find(x => x.codigo === k)).filter(Boolean); if (f.length) return [...f, ...its.filter(x => !f.includes(x)).sort(c.ord)]; }
    return [...its].sort(c.ord); };
  const cur = () => st.vista === 'gen' ? st.g : (st.vista === 'gral' && cfg.panorama) ? st.sel[cfg.panorama.dim] : st.sel[st.vista];   // Panorama (cfg.panorama): el elemento activo es el tema elegido con los botones
  // cfg.aniosMov (opcional) = lista de dimensiones (p. ej. ['dep']) cuya gráfica usa 4 años móviles de 12 meses (item.serie_anios) en lugar de los últimos 12 meses
  const am = k => Array.isArray(cfg.aniosMov) && cfg.aniosMov.includes(k);
  // cfg.pmov (opcional) = ventana que se compara año a año en esa gráfica: {meses: 5, card: 'Ventana móvil', ant: 'mismo periodo del año anterior'}. Por defecto: año móvil de 12 meses
  const PM = {meses: 12, card: 'Años móviles', ant: 'año móvil anterior', ...(cfg.pmov || {})};
  // G.por[dim].barras (opcional): la gráfica de años móviles se dibuja como barras verticales, una por año móvil, con el rango (p. ej. "Nov 25–Oct 26") en el eje X.
  // Usa item.serie_anios = [{rango: 'Nov 21–Oct 22', valor, var_anual_pct}, ...]. barras: 'suma' (solo si el valor del año es la suma de los 12 meses, p. ej. conteos): si el JSON no la trae, se deriva
  // de serie_12m (año móvil actual y el anterior, con valor_hace_12). Con barras: true no se deriva nada (p. ej. % del índice, que no se suma): sin serie_anios queda la línea de los últimos 12 meses
  const sumaDe = k => !!(G.por && G.por[k] && G.por[k].barras === 'suma');
  const barrasDe = k => !!(G.por && G.por[k] && G.por[k].barras);
  const aniosDerivados = d => {
    const s = (d.serie_12m || []).slice(-PM.meses);   // los últimos PM.meses meses (12 = año móvil; 5 = ventana móvil de 5 meses)
    if (s.length < PM.meses || s.some(p => p.valor == null || p.valor_hace_12 == null)) return null;
    const a = s[0], b = s[s.length - 1], yy = n => String(n).slice(-2),
      ra = k => a.anio === b.anio ? `${a.mes}–${b.mes} ${yy(b.anio - k)}` : `${a.mes} ${yy(a.anio - k)}–${b.mes} ${yy(b.anio - k)}`;
    const cur = s.reduce((t, p) => t + p.valor, 0), prev = s.reduce((t, p) => t + p.valor_hace_12, 0);
    return [{mes: ra(1), rango: ra(1), anio: b.anio - 1, valor: prev, valor_hace_12: null, var_anual_pct: null},
      {mes: ra(0), rango: ra(0), anio: b.anio, valor: cur, valor_hace_12: prev, var_anual_pct: prev > 0 ? +((cur - prev) / prev * 100).toFixed(2) : null}];
  };
  const entSerie = (v, d) => ({nombre: dims[v].nom(d), datos: dims[v].serie(d), anios: am(v) ? (d.serie_anios && d.serie_anios.length ? d.serie_anios : sumaDe(v) ? aniosDerivados(d) : null) : null, tipo: v, d});
  const hallaz = () => (D.hallazgos || []).filter(x => !esNac(x) && !esVarMes(x));
  const hayTop = v => items(v).length && dims[v].top;
  // cfg.graf(d, mm, ctx) es opcional: ctx 'nac' (fichas de Nacional) o 'ent' (elemento elegido). Si no devuelve nada, se usa la gráfica estándar.
  const graf = (d, mm, ctx, anual, ov) => (cfg.graf && cfg.graf(d, mm, ctx)) || grafica(d, mm, ctx, anual, ov);
  // Formatos opcionales de G: dec (número o (serie, ctx) => número), unit (texto o (ctx, D) => texto), vd (decimales de las variaciones), nulo (texto cuando no hay variación)
  const dcv = (d, ctx) => typeof G.dec === 'function' ? G.dec(d, ctx, cur()) : G.dec;
  const ucv = (ctx, d) => typeof G.unit === 'function' ? G.unit(ctx, D, cur(), d) : G.unit;   // d (opcional): puntos de la serie, para unidades que cambian por serie
  // Títulos opcionales de las fichas: cfg.tit = {c12, cmm, ent}, texto o D => texto
  const tit = (k, def) => { const v = cfg.tit && cfg.tit[k]; return esc(typeof v === 'function' ? v(D, cur()) : v || def); };
  const cl = k => k ? ` class="${k}"` : '';
  // G.useBanda (opcional): las variaciones dentro de D.hero.banda_pct se muestran neutras ("en línea"), sin color
  // G.por (opcional) = {tipo: {...}}: valores de G que cambian para un tipo de dimensión (p. ej. dep) cuando el resto de la página usa otra lógica
  const Gt = tipo => G.por && G.por[tipo] ? {...G, ...G.por[tipo]} : G;
  const banda = (v, g = G) => !!(g.useBanda && D && D.hero && D.hero.banda_pct != null && v != null && Math.abs(v) <= D.hero.banda_pct);
  const vcl = (v, g = G) => cls(banda(v, g) ? 0 : v);
  const hlab = (h, x) => typeof h.label === 'function' ? h.label(x) : h.label;
  const med = c => typeof c.medida === 'function' ? c.medida(D) : c.medida;
  const tit0 = c => typeof c.titulo === 'function' ? c.titulo(D) : c.titulo;   // título del panel de la lista (puede ser dinámico)
  const subx = (c, x) => { const t = c.sub && c.sub(x); return t ? `<small class="mute">${esc(t)}</small>` : ''; };
  renderCb = () => { if (D) render(); };

  fetch(URL_JSON, {cache: 'no-store'}).then(r => { if (!r.ok) throw new Error(r.status); return r.json(); })
    .then(d => {
      D = d; st.g = D.serie && D.serie.doce_meses ? {nombre: cfg.nacTitle, datos: D.serie.doce_meses, nac: true, tipo: 'nac'} : null;   // sin D.serie (indicadores sin Total) no hay ficha nacional
      K.forEach(v => { const p = ord(v)[0]; st.sel[v] = p ? entSerie(v, p) : null; });
      // Si el JSON no trae una dimensión (o no hay destacados), se oculta su pestaña del header
      document.querySelectorAll('[data-vista]').forEach(b => {
        const v = b.dataset.vista;
        if ((dims[v] && !items(v).length) || (v === 'dest' && !hallaz().length) || (v === 'gen' && cfg.sinTotal) || (v === 'gral' && !cfg.general && !cfg.panorama)) b.style.display = 'none';
      });
      render();
    })
    .catch(() => { $('#app').innerHTML = `<div class="card err">No se pudo cargar <b>${esc(URL_JSON)}</b>.<br><span class="mute">Publícalo en la carpeta data/ junto a esta página (si abres el HTML desde el disco, el navegador bloquea la lectura: usa un servidor local).</span></div>`; });

  function titulo() {
    const p = D.periodo || {}, norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const busca = t => (norm(t).match(/\b(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*\b/) || [])[1];
    const m = busca(p.mes_nombre) || busca(p.etiqueta), t = $('#hdTitle');
    t.textContent = m ? `${cfg.title} - ${m[0].toUpperCase()}${m.slice(1)}` : cfg.title;
    const dlt = cfg.deltaMes(D);
    if (dlt != null && Math.abs(dlt) >= 0.005) {
      const ar = document.createElement('span');
      ar.className = 'ar ' + (dlt > 0 ? 'up' : 'dn'); ar.textContent = dlt > 0 ? '▲' : '▼';
      ar.setAttribute('aria-label', dlt > 0 ? 'subió frente al mes anterior' : 'bajó frente al mes anterior');
      t.appendChild(ar);
    }
  }

  function render() {
    document.title = `${cfg.docTitle} · Así Vamos`; titulo();
    const v = st.vista;
    document.body.dataset.avVista = v;   // permite CSS por vista (p. ej. body[data-av-vista="comp"])
    document.querySelectorAll('[data-vista]').forEach(b => b.setAttribute('aria-pressed', b.dataset.vista === v));
    if (cfg.tabMes && D && D.periodo && D.periodo.mes_nombre) document.querySelectorAll(`[data-vista="${cfg.tabMes}"]`).forEach(b => { b.textContent = D.periodo.mes_nombre; });   // p. ej. Por tema -> Octubre
    if (v === 'gen') {
      // Carrusel: Indicador → Últimos 12 meses → Mismo mes por año → Top de cada dimensión
      const tops = (cfg.nacNav ? nacDims() : K.filter(hayTop)).map(k => { const pl = cfg.nacNav ? nacDef(k).plural : dims[k].plural, lb = cfg.nacNav ? pl : 'Top ' + pl.toLowerCase(); return `
        <section class="card ctop" data-k="${k}" data-lbl="${lb}" aria-label="${lb}">${topInner(k)}</section>`; }).join('');
      $('#app').innerHTML = `
      <div class="top g" id="top">
        ${cfg.nacNav && cfg.estandar ? '<div class="dm-btns" id="nbar" role="group" aria-label="Contenido de Nacional"></div>' : ''}
        <div class="cnav" id="cnav"></div>
        <div class="carw"><div class="car">
          <section class="card hero" id="hero" aria-label="Indicador"></section>
          <section class="card cg cs1" data-lbl="${esc(cfg.tabsGen ? cfg.tabsGen[0].lbl : 'Últimos 12 meses')}" aria-label="Últimos 12 meses">${cfg.tabsGen ? `<div class="tabs htabs gtabs" role="group" aria-label="Gráfica">${cfg.tabsGen.map((t, i) => `<button data-gn="${i}" aria-pressed="${(st.gn || 0) === i}">${esc(t.lbl)}</button>`).join('')}</div>` : ''}<h3 class="cgt" id="c12T">${tit('c12', 'Últimos 12 meses')}</h3><div class="gch" id="c12"></div></section>
          <section class="card cg cs2" data-lbl="Mismo mes por año" aria-label="Mismo mes por año"><h3 class="cgt">${tit('cmm', 'Mismo mes por año')}</h3><div class="gch" id="cmm"></div></section>${tops}
        </div></div>
      </div>`;
    } else if (v === 'dest') {
      $('#app').innerHTML = `<section class="card cdest" aria-label="Destacados"><h2>Destacados</h2>${hallazgosHtml()}</section>`;
    } else if (dims[v] && dims[v].foco) { focoRender();
    } else if (dims[v] && dims[v].tres) { tresRender();
    } else if (dims[v]) {
      const c = dims[v];
      $('#app').innerHTML = `
      <div class="top${c.combo ? ' cbx' : ''}${c.selDer ? ' sel-der' : ''}" id="top">
        ${c.trayMes ? `<div class="dm-btns" role="group" aria-label="Contenido"><button type="button" data-dm="tray" aria-pressed="${(st.dm || 'tray') === 'tray'}">Trayectoria</button><button type="button" data-dm="mes" aria-pressed="${st.dm === 'mes'}">${esc(typeof c.trayMes.mes === 'function' ? c.trayMes.mes(D) : c.trayMes.mes || 'Último mes procesado')}</button>${c.cruce ? `<button type="button" data-dm="cruce" aria-pressed="${st.dm === 'cruce'}">${esc(c.cruce.lbl)}</button>` : ''}${c.ventana ? `<button type="button" data-dm="ven" aria-pressed="${st.dm === 'ven'}">${esc(nacTxt(c.ventana.lbl))}</button>` : ''}</div>` : ''}
        <section class="card cl" aria-label="${esc(tit0(c))}">
          <div class="head"><h2>${esc(tit0(c))}</h2><small class="mute">${med(c)}</small></div>
          <div class="clfoot"><small class="mute clm">${med(c)}</small>${c.medidas && cfg.medidas ? '' : `<p class="ref">${c.ref(D)}</p>`}</div>
          <div class="selW"><span class="selT" id="selT"></span><select class="selL" id="selLista" aria-label="Elegir"></select></div>
          ${c.medidas && cfg.medidas ? '<div class="mdd mmenu" id="mmenu"></div>' : ''}
          <div class="list" id="lista"></div>
        </section>
        <div class="cnav" id="cnav"></div>
        <div class="carw"><div class="car">
          ${c.combo ? `<section class="card cg cgx" id="cTop" data-lbl="${esc(c.graficas[comboIdx(c).top[0]].lbl)}" aria-label="${esc(c.graficas[comboIdx(c).top[0]].lbl)}"><div class="tabs htabs gtabs" id="cTabs" role="group" aria-label="Contenido"></div><div id="cTopB"></div></section>
          <section class="card cg" id="cLow" data-lbl="${esc(c.graficas[comboIdx(c).low].lbl)}" aria-label="${esc(c.graficas[comboIdx(c).low].lbl)}"><div id="cLowB"></div></section>` : `<section class="card hero" id="hero" aria-label="Indicador"></section>${c.hijos ? `
          <section class="card hero gr cacts" id="heroHijos" data-lbl="${esc(hlab(c.hijos, st.sel[v].d))}" aria-label="${esc(hlab(c.hijos, st.sel[v].d))}"></section>` : ''}${c.hijos2 ? `
          <section class="card hero gr cacts" id="heroMun" data-lbl="${esc(hlab(c.hijos2, st.sel[v].d))}" aria-label="${esc(hlab(c.hijos2, st.sel[v].d))}"></section>` : ''}
          ${c.ventana ? `<section class="card cg" id="heroVen" data-lbl="${esc(nacTxt(c.ventana.lbl))}" aria-label="${esc(nacTxt(c.ventana.lbl))}"></section>` : ''}
          ${c.cruce ? `<section class="card cg" id="heroCruce" data-lbl="${esc(c.cruce.plural)}" aria-label="${esc(c.cruce.plural)}"></section>` : ''}
          ${c.trayMes ? `<section class="card cg cs1" data-lbl="Últimos 12 meses" aria-label="Últimos 12 meses"><h3 class="cgt" id="chartT"></h3><div class="gch" id="chart"></div></section>
          <section class="card cg cs2" data-lbl="Mismo mes por año" aria-label="Mismo mes por año"><h3 class="cgt" id="chart2T"></h3><div class="gch" id="chart2"></div></section>` : c.graficas ? `<section class="card cg" data-lbl="Gráficas" aria-label="Gráficas">
            <div class="tabs htabs gtabs" role="group" aria-label="Gráfica">${c.graficas.map((g, i) => `<button data-gtab="${i}" aria-pressed="${(st.gtab || 0) === i}">${esc(g.lbl)}</button>`).join('')}</div>
            <div class="head"><h2 id="serieT"></h2></div>
            <div id="chart"></div>
          </section>` : `<section class="card cg" data-lbl="${am(v) ? PM.card : 'Últimos 12 meses'}" aria-label="Serie">
            <div class="head"><h2 id="serieT"></h2></div>
            <div id="chart"></div>
          </section>`}`}
        </div></div>
      </div>`;
      lista();
      if (c.trayMes) { st.dm = st.dm || 'tray'; $('#top').dataset.dm = st.dm; }   // el CSS (escritorio) muestra las gráficas o la ficha con sus hijos según este modo
    } else if (v === 'gral' && cfg.panorama) { panoramaRender();
    } else if (v === 'gral' && cfg.general) { general(); }
    else if (cfg.custom && cfg.custom[v]) { cfg.custom[v](D); carNav(true); }
    if (v === 'gen' || dims[v]) { hero(); serie(); }
    if (cfg.vistaDD && (v === 'gen' || dims[v])) vddFila();
  }
  // cfg.vistaDD: el desplegable de vista es un hijo de la rejilla (.top): columna derecha, fila 1 (la misma de la barra de botones de la izquierda); el panel derecho arranca en la fila 2
  function vddFila() { const t = $('#top'), h = vddHtml(); if (!t || !h) return; t.querySelectorAll(':scope > .vdd').forEach(x => x.remove()); t.insertAdjacentHTML('afterbegin', h); }

  // Vista "General" (cfg.general, opcional; pestaña data-vista="gral"): resumen de los temas.
  //  - Panel izquierdo: una tarjeta con 3 columnas (una por tema): valor del mes (cifra real).
  //  - Misma tarjeta: bajo cada KPI, mini-gráfica de los últimos 5 meses de ese tema, barras + línea de tendencia (serie_12m, escala propia).
  //  - Sin Top: el listado de departamentos vive en la pestaña Dptos (dims.dep.fila).
  // cfg.general = {dim, orden, escalaPropia, titulo, graf, refHero,
  //   card: (x, D) => {nom, big, unit, ref}, serie: (x, max) => {nombre, unidad, dec}}
  const GEN_CSS = `
  body[data-av-vista="gral"] .top #hero{display:block!important}
  .gk-wrap{container-type:inline-size;margin-top:10px}
  /* Por defecto (tarjeta angosta): las 3 variables apiladas, una debajo de otra */
  .gk-w{display:grid;grid-template-columns:minmax(0,1fr);row-gap:0}
  .gk-col{min-width:0;display:flex;flex-direction:column;gap:6px}
  .gk-col+.gk-col{border-top:1px solid #e5e7eb;margin-top:12px;padding-top:12px}
  .gk{appearance:none;background:none;border:0;padding:0;margin:0;font:inherit;color:inherit;text-align:left;cursor:pointer;min-width:0;display:flex;flex-direction:column;gap:2px;flex:0 0 auto}
  .gk .gn{font-weight:700;font-size:1em;line-height:1.25}
  .gk-w .gk .big{display:block;text-align:left;font-size:clamp(28px,11cqw,42px);line-height:1.05}
  .gk-w .gk .big span{display:block;margin:3px 0 0;font-size:clamp(13px,4cqw,17px);line-height:1.1;text-align:left}
  .gk small{line-height:1.25}
  .gk-mini{width:100%;height:auto;display:block;margin-top:auto;padding-top:6px}
  .gk-mini text{font-family:inherit;fill:var(--ink,#12303d)}
  .gk-mini .xl{font-size:11px;fill:#5b6f7a}
  .gk-mini .v{font-size:11px;font-weight:700}
  .gk-sub{margin:10px 0 0;font-size:.85em}
  /* Tarjeta ancha (>= 560 px de ancho útil): 3 columnas con divisores verticales */
  @container (min-width:400px){
    .gk-w{grid-template-columns:repeat(3,minmax(0,1fr));column-gap:14px}
    .gk-col+.gk-col{border-top:0;margin-top:0;padding-top:0;border-left:1px solid #e5e7eb;padding-left:14px}
    .gk .gn{min-height:2.5em}
    .gk-w .gk .big{font-size:clamp(26px,8cqw,42px)}
    .gk-w .gk .big span{font-size:clamp(12px,3cqw,17px)}}
  @media(max-width:600px){.gtop-d{display:none!important}}
  @media(min-width:601px){
    .gtop-m{display:none!important}
    /* Escritorio: el contenedor se acomoda solo. Tarjeta a la izquierda (mínimo ~460 px para que quepan las 3 columnas) y Top 5 a la derecha;
       si no caben lado a lado, el Top 5 baja debajo de la tarjeta (que ocupa todo el ancho). Sin breakpoints a ojo */
    body[data-av-vista="gral"] .top{display:flex!important;flex-wrap:wrap!important;align-items:flex-start!important;align-content:flex-start!important;gap:12px!important;direction:ltr!important;grid-template-columns:none!important}
    body[data-av-vista="gral"] .top>*{direction:ltr!important;align-self:flex-start!important;margin-top:0!important}
    body[data-av-vista="gral"] .top .carw{order:1!important;flex:1 1 470px!important;min-width:min(100%,470px)!important;width:auto!important;max-width:none!important;height:auto!important;display:block!important}
    body[data-av-vista="gral"] .top .car{display:block!important;height:auto!important}
    body[data-av-vista="gral"] .top .car>.card{margin-top:0!important}
    body[data-av-vista="gral"] .top .cl{order:2!important;flex:0 1 270px!important;min-width:min(100%,250px)!important;width:auto!important;max-width:none!important;height:auto!important;max-height:none!important}
    body[data-av-vista="gral"] .top .cl .gwrap,body[data-av-vista="gral"] .top .cl .glist{max-height:none!important;height:auto!important;overflow:visible!important}}
  .gk-w .gk .big{text-align:left!important;display:block!important}
  .gk-w .gk .big span{display:block!important;text-align:left!important}`;
  if (Object.values(dims).some(d => d.fila) && !document.getElementById('avListCss')) { const st1 = document.createElement('style'); st1.id = 'avListCss';
    st1.textContent = '.lrow{background:transparent;width:100%;text-align:left;font:inherit;color:inherit;cursor:pointer}.lrow[aria-pressed="true"]{background:rgba(18,48,61,.08)}.lrow.solo{display:flex;align-items:center;gap:10px;padding:10px 12px}.lrow.solo .nm{flex:1 1 auto;min-width:0}.lrow.solo .wrap{white-space:normal;overflow-wrap:anywhere}.lrow:hover{background:rgba(18,48,61,.05)}.lrow.solo .vl{flex:none;text-align:right;white-space:nowrap}'; document.head.appendChild(st1); }
  // Disposición combo (escritorio): las dos tarjetas del carrusel van una debajo de la otra; en celular siguen siendo carrusel
  if (Object.values(dims).some(d => d.combo) && !document.getElementById('avComboCss')) { const st2 = document.createElement('style'); st2.id = 'avComboCss';
    st2.textContent = `@media(min-width:601px){
      .top.cbx .carw{display:block!important;grid-column:2 / -1!important;grid-row:1!important;flex:1 1 auto!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;max-height:none!important;overflow:visible!important}
      .top.cbx .car{display:flex!important;flex-direction:column!important;gap:12px!important;width:100%!important;min-width:0!important;height:auto!important;max-height:none!important;overflow:visible!important}
      .top.cbx .car>.card{order:0!important;flex:0 0 auto!important;width:auto!important;max-width:none!important;height:auto!important;max-height:none!important;margin-top:0!important}}
      .top.cbx .gwrap .glist{max-height:420px;overflow-y:auto}`;
    document.head.appendChild(st2); }
  // dim.selDer (opcional): en escritorio invierte el sentido de las columnas de .top (la lista/selector pasa a la derecha) y restaura el normal en sus hijos.
  // Es el mismo mecanismo que usa la vista General: no toca tamaños ni posiciones, solo el orden de las columnas. En celular no cambia
  if (Object.values(dims).some(d => d.selDer) && !document.getElementById('avSelDerCss')) { const st3 = document.createElement('style'); st3.id = 'avSelDerCss';
    st3.textContent = `@media(min-width:601px){
      body .top.sel-der{direction:rtl}
      body .top.sel-der>*{direction:ltr}
      /* Mismo espacio entre la barra de pestañas y los paneles que en Por tema (#app: margen 0 + 12 px de padding; .top y sus columnas sin margen ni padding superior) */
      #app:has(>.top.sel-der){margin-top:0!important;padding-top:12px!important;box-sizing:border-box}
      body .top.sel-der{margin-top:0!important;padding-top:0!important}
      body .top.sel-der>.cl,body .top.sel-der>.carw{margin-top:0!important}}`;
    document.head.appendChild(st3); }
  // cfg.estandar (opcional): botones Trayectoria / Top ... en Nacional y disposición estándar de escritorio
  if (cfg.estandar && !document.getElementById('avEstandarCss')) { const st4 = document.createElement('style'); st4.id = 'avEstandarCss';
    st4.textContent = `
  /* cfg.estandar (opcional): disposición estándar de escritorio, la misma de "Por tema" (.top.fx): panel(es) a la izquierda 2fr, tarjeta del indicador o lista a la derecha 1fr,
     14 px entre columnas, columnas del mismo alto (mínimo 612 px) y 12 px entre el encabezado y los paneles. En celular no cambia nada salvo los botones de Nacional */
  @media(min-width:601px){
    body.det #app{padding-top:12px;padding-bottom:24px}
    /* Nacional (con botones Trayectoria / Top ...; [data-gm] solo existe con cfg.estandar) */
    body.det .top.g[data-gm]{grid-template-columns:minmax(0,2fr) minmax(0,1fr);gap:14px;align-items:stretch;min-height:clamp(460px,calc(100dvh - 214px),612px)}
    body.det .top.g[data-gm] .car>.hero{grid-column:2;grid-row:1/3}
    body.det .top.g[data-gm] .car>.cs1,body.det .top.g[data-gm] .car>.cs2{grid-column:1}
    body.det .top.g[data-gm]:not([data-gm="graf"]) .car>.ctop{grid-column:1;grid-row:1/3}
    /* En 2/3 del ancho los dos bloques de un Top lado a lado quedan apretados: se apilan */
    body.det .top.g[data-gm]:not([data-gm="graf"]) .ctop .tres{grid-template-columns:minmax(0,1fr);gap:16px}
    body.det .top.g[data-gm]:not([data-gm="graf"]) .ctop .glist{max-height:260px}
    /* Tarjeta del indicador compacta: variaciones en 2 columnas, cifra algo menor y filas del histórico más juntas */
    body.det .top.g[data-gm] .car>.hero .big{font-size:54px}
    body.det .top.g[data-gm] .car>.hero .vars{grid-template-columns:1fr 1fr;gap:6px 12px}
    body.det .top.g[data-gm] .car>.hero .prev .pr{padding:2px 0}
    body.det .top.g[data-gm] .car>.hero .src{font-size:12px;line-height:1.25}
    body.det .top.g[data-gm] .car>.hero .prev .th{font-size:12px;line-height:1.2}
    body.det .top.g[data-gm] .car>.hero .vars span{font-size:12px;line-height:1.15}
    /* Vistas por dimensión (lista + gráfica + indicador): la lista pasa a la derecha */
    body.det .top:has(>.cl){grid-template-columns:minmax(0,2fr) minmax(0,1fr);grid-template-rows:minmax(300px,1fr) auto;gap:14px;align-items:stretch;min-height:clamp(460px,calc(100dvh - 214px),612px)}
    body.det .top:has(>.cl)>.cl{grid-column:2;grid-row:1/3}
    body.det .top:has(>.cl) .car>.cg{grid-column:1;grid-row:1}
    body.det .top:has(>.cl) .car>.hero{grid-column:1;grid-row:2}
    body.det .top:has(>.cl) .car>.hero .glist{max-height:190px}
    body.det .top:has(>.cl) .car>.hero .src{font-size:12px;line-height:1.25}
    body.det .top:has(>.cl) .car>.hero .vars span{font-size:12px;line-height:1.15}}
  /* Botones Trayectoria / Top ... de Nacional (.gmtabs y no .htabs: shell.css oculta .htabs dentro del hero en celular) */
  body.det .hero .gmtabs{margin:0 0 6px}
  body.det .hero .gmtabs .tabs{margin-bottom:6px;flex-wrap:wrap;gap:6px}
  body.det .hero .gmtabs .tabs button{flex:1 1 auto;min-width:0;max-width:100%;padding:4px 6px;font-size:13px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
  @media(max-width:600px){
    body.det .top.g .hero:not(.gr){grid-template-areas:"gm gm" "big vars" "prev prev" "src src"!important}
    body.det .top.g .hero .gmtabs{grid-area:gm;margin:0}}`;
    document.head.appendChild(st4); }
  // dims[v].trayMes (opcional; no confundir con dim.tray de las vistas con foco) = {mm: d => serie de "Mismo mes por año" (por defecto d.serie_mismo_mes), mes: texto o D => texto, p. ej. el nombre del mes}: en la vista de esa dimensión,
  // dos botones sobre la lista: Trayectoria (Últimos 12 meses + Mismo mes por año, igual que Nacional) y Último mes (ficha del elemento + lista de sus hijos).
  // Solo escritorio: en celular siguen las fichas del carrusel (indicador, hijos y gráficas) y los botones se ocultan.
  if (K.some(k => dims[k].trayMes) && !document.getElementById('avTrayCss')) { const st5 = document.createElement('style'); st5.id = 'avTrayCss';
    st5.textContent = `
  /* Botones Trayectoria / mes / cruces: barra segmentada sobre la columna izquierda (mismo estilo que los botones de tema de Narcotráfico) */
  .dm-btns{display:none}
  @media(max-width:600px){body.det .top>.dm-btns{display:none!important}}
  @media(min-width:601px){
    body.det .top>.dm-btns{display:flex;gap:0;flex-wrap:nowrap;border-radius:8px;overflow:hidden;background:#e3e9ed;grid-column:1;grid-row:1;align-self:start;min-width:0;flex:none;height:34px;min-height:34px}
    body.det .top>.dm-btns button{flex:1 1 auto;min-width:0;height:34px;padding:0 8px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:0;border-radius:0;background:transparent;color:#12303d;font:inherit;font-size:13px;font-weight:600;box-shadow:inset 0 -3px 0 transparent;cursor:pointer;transition:background .15s}
    body.det .top>.dm-btns button+button{border-left:1px solid rgba(18,48,61,.12)}
    body.det .top>.dm-btns button:hover{background:rgba(18,48,61,.07)}
    body.det .top>.dm-btns button[aria-pressed="true"]{background:#14303f;color:#fff;box-shadow:inset 0 -3px 0 #e0852a}
    body.det .top>.dm-btns button:focus-visible{outline:2px solid #12303d;outline-offset:-2px}
    /* Rejilla: fila 1 = botones (columna izquierda); el contenido baja una fila; la tarjeta derecha ocupa todas las filas */
    body.det .top:has(>.dm-btns){grid-template-rows:34px minmax(300px,1fr) auto}
    body.det .top:has(>.dm-btns)>.cl{grid-column:2;grid-row:1/4}
    body.det .top:has(>.dm-btns) .car>.cg{grid-row:2}
    body.det .top:has(>.dm-btns) .car>.hero{grid-row:3}
    /* Trayectoria: las dos gráficas a la izquierda, una debajo de otra; la ficha y la lista de hijos se ocultan */
    body.det .top[data-dm="tray"]:has(>.dm-btns) .car>.cs1{grid-column:1;grid-row:2}
    body.det .top[data-dm="tray"]:has(>.dm-btns) .car>.cs2{grid-column:1;grid-row:3}
    body.det .top[data-dm="tray"]:has(>.dm-btns) .car>.hero,body.det .top[data-dm="tray"]:has(>.dm-btns) .car>#heroHijos{display:none!important}
    /* Último mes: ficha del elemento arriba y la lista de hijos debajo; las gráficas se ocultan */
    body.det .top[data-dm="mes"]:has(>.dm-btns){grid-template-rows:34px auto auto;align-content:start}
    body.det .top[data-dm="mes"]:has(>.dm-btns) .car>.cs1,body.det .top[data-dm="mes"]:has(>.dm-btns) .car>.cs2{display:none!important}
    body.det .top[data-dm="mes"]:has(>.dm-btns) .car>#hero{grid-column:1;grid-row:2}
    body.det .top[data-dm="mes"]:has(>.dm-btns) .car>#heroHijos{display:block!important;grid-column:1;grid-row:3;overflow:visible}
    body.det .top[data-dm="mes"]:has(>.dm-btns) .car>#heroHijos .glist{max-height:260px}
    /* Cruce (Ciudades / Divisiones) y ventana (últimos N meses): solo la tabla a la izquierda; en las otras modalidades la tarjeta se oculta (en celular es una ficha más del carrusel) */
    body.det .top[data-dm="tray"]:has(>.dm-btns) .car>#heroCruce,body.det .top[data-dm="mes"]:has(>.dm-btns) .car>#heroCruce,body.det .top[data-dm="ven"]:has(>.dm-btns) .car>#heroCruce,
    body.det .top[data-dm="tray"]:has(>.dm-btns) .car>#heroVen,body.det .top[data-dm="mes"]:has(>.dm-btns) .car>#heroVen,body.det .top[data-dm="cruce"]:has(>.dm-btns) .car>#heroVen{display:none!important}
    body.det .top:is([data-dm="cruce"],[data-dm="ven"]):has(>.dm-btns){grid-template-rows:34px auto auto;align-content:start}
    body.det .top:is([data-dm="cruce"],[data-dm="ven"]):has(>.dm-btns) .car>:is(.cs1,.cs2,#hero,#heroHijos){display:none!important}
    body.det .top[data-dm="cruce"]:has(>.dm-btns) .car>#heroCruce,body.det .top[data-dm="ven"]:has(>.dm-btns) .car>#heroVen{display:block!important;grid-column:1;grid-row:2}
    body.det .top:is([data-dm="cruce"],[data-dm="ven"]):has(>.dm-btns) :is(#heroCruce,#heroVen) .tscroll{max-height:min(560px,calc(100dvh - 270px))}}`;
    document.head.appendChild(st5); }

  if ((cfg.nacNav || cfg.medidas || cfg.vistaDD || K.some(k => dims[k].cruce)) && !document.getElementById('avTablaCss')) { const st6 = document.createElement('style'); st6.id = 'avTablaCss';
    st6.textContent = `
    /* cfg.nacNav: tablas compactas de 3 columnas (# · nombre · valor). Sin scroll horizontal: la 1.ª y la 3.ª columna son angostas y el nombre se parte en líneas */
    .tbw{display:flex;flex-direction:column;gap:8px;min-width:0}
    .tscroll{overflow-x:hidden;overflow-y:auto;max-height:440px;border:1px solid #e5e7eb;border-radius:8px}
    .tbl{border-collapse:separate;border-spacing:0;width:100%;table-layout:fixed;font-size:13px}
    .tbl th,.tbl td{padding:7px 8px;text-align:left;vertical-align:top;border-bottom:1px solid #eef0f3;background:#fff;font-weight:400}
    .tbl thead th{position:sticky;top:0;z-index:2;font-weight:700;font-size:12px;color:#4b5563;background:#f8fafc}
    .tbl .tp{width:34px;padding-left:4px;padding-right:4px;text-align:center;color:#6b7280}
    .tbl .tn{font-weight:600;overflow-wrap:anywhere}
    .tbl .tn small{display:block;font-weight:400;font-size:11.5px;margin-top:1px}
    .tbl .tn .tbn{display:block}
    .tbl .tc{width:132px;text-align:right}
    .tbl .tc small{display:block;font-size:11.5px;margin-top:1px}
    .tbl .tc strong{font-size:14px}
    .tbl tr.trw[data-rowbtn]{cursor:pointer}
    .tbl tr.trw[data-rowbtn]:hover td,.tbl tr.trw[data-rowbtn]:hover th{background:#f3f6fa}
    .tbl tr.nac td,.tbl tr.nac th{background:#eef4f8;font-weight:600;cursor:default}
    .tbl .tbn{all:unset;cursor:pointer;display:block;font:inherit;color:inherit;text-align:left}
    .tbl .tbn:focus-visible{outline:2px solid #2563eb;outline-offset:2px}
    .tpie{margin:0;font-size:12.5px;line-height:1.4}
    /* dims[k].buscar: buscador y filtro sobre la tabla (Subclases) */
    .tbq{display:flex;flex-wrap:wrap;align-items:center;gap:6px;flex:none}
    .tbq-i,.tbq-s{box-sizing:border-box;min-height:36px;padding:6px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#12303d;font:inherit;font-size:13px}
    .tbq-i{flex:1 1 160px;min-width:0}
    .tbq-s{flex:1 1 180px;min-width:0;max-width:100%}
    .tbq-i:focus-visible,.tbq-s:focus-visible{outline:2px solid #e0852a;outline-offset:1px}
    .tbq-n{flex:1 0 100%;font-size:11.5px}.tbq-n:empty{display:none}
    .tbl tr[hidden]{display:none}
    .tbq-vacio{margin:0;font-size:12.5px}
    /* Lista de componentes del panel derecho: las 4 medidas quedan visibles, una por fila; se atenúan mientras está activo el Historial */
    /* un solo bloque: borde común con esquinas apenas curvas y filas separadas por una línea fina (no burbujas sueltas) */
    body.det .hero .gmtabs .tabs.nlist{display:flex;flex-direction:column;flex-wrap:nowrap;gap:0;padding:0;background:#fff;border:1px solid #cbd5e1;border-radius:8px;overflow:hidden}
    body.det .hero .gmtabs .tabs.nlist button{flex:none;width:100%;margin:0;text-align:left;white-space:normal;overflow:visible;text-overflow:clip;padding:7px 10px;border:0;border-radius:0;box-shadow:none}
    body.det .hero .gmtabs .tabs.nlist button+button{border-top:1px solid #e5e7eb}
    body.det .hero .nnav[data-hist="true"] .nlist button:not([aria-pressed="true"]){opacity:.75}
    body.det .hero .vars:empty{display:none}
    /* cfg.medidas: menú de medidas sobre el listado (mismo bloque de filas que tenía Nacional) y tabla dentro del listado, sin scroll propio (scrollea .list) */
    body.det .mdd{position:relative;z-index:6;flex:none;margin:0 0 10px}
    body.det .mdd-btn{all:unset;box-sizing:border-box;width:100%;display:flex;align-items:center;justify-content:space-between;gap:10px;padding:8px 10px;border-radius:8px;background:#14303f;color:#fff;font-size:13.5px;line-height:1.25;font-weight:600;cursor:pointer;text-align:left}
    body.det .mdd-btn:hover{background:#1b3f52}
    body.det .mdd-btn:focus-visible,body.det .mdd-list button:focus-visible{outline:2px solid #e0852a;outline-offset:-2px}
    body.det .mdd-ch{flex:none;width:8px;height:8px;border-right:2px solid currentColor;border-bottom:2px solid currentColor;transform:translateY(-2px) rotate(45deg);transition:transform .15s}
    body.det .mdd-btn[aria-expanded="true"] .mdd-ch{transform:translateY(2px) rotate(-135deg)}
    body.det .mdd:has(.mdd-list:not([hidden])){z-index:12}
    body.det .npreg{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;margin:0 0 12px}
    body.det .npreg button{box-sizing:border-box;min-height:42px;padding:6px 10px;border:1px solid #cbd5e1;border-radius:8px;background:#fff;color:#12303d;font:inherit;font-size:13px;font-weight:600;line-height:1.25;text-align:left;white-space:normal;cursor:pointer;box-shadow:inset 0 -3px 0 transparent}
    body.det .npreg button:hover{background:#f3f6fa}
    body.det .npreg button[aria-pressed="true"]{background:#14303f;border-color:#14303f;color:#fff;box-shadow:inset 0 -3px 0 #e0852a}
    body.det .npreg button:focus-visible{outline:2px solid #e0852a;outline-offset:2px}
    @media(min-width:601px){
      /* Nacional con barra: fila 1 = botones (columna izquierda); gráficas o tabla bajan una fila; la tarjeta del indicador ocupa todas las filas */
      body.det .top.g[data-gm]:has(>.dm-btns){grid-template-rows:34px minmax(300px,1fr) auto}
      body.det .top.g[data-gm]:has(>.dm-btns) .car>.hero{grid-column:2;grid-row:1/4}
      body.det .top.g[data-gm]:has(>.dm-btns) .car>.cs1{grid-column:1;grid-row:2}
      body.det .top.g[data-gm]:has(>.dm-btns) .car>.cs2{grid-column:1;grid-row:3}
      body.det .top.g[data-gm]:not([data-gm="graf"]):has(>.dm-btns) .car>.ctop{grid-column:1;grid-row:2/4}
      body.det .top.g[data-gm]:has(>.dm-btns) .car>.hero .nnav>.tabs{display:none}}
    body.det .hero .gmtabs .tabs.nsw{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}
    body.det .hero .gmtabs .tabs.nsw button{min-width:0;padding-left:0;padding-right:0;font-size:11px;letter-spacing:-.1px;overflow:visible;text-overflow:clip;white-space:nowrap}
    body.det .vdd .mdd-btn{background:#e0852a}
    body.det .vdd .mdd-btn:hover{background:#c9741f}
    body.det .vdd .mdd-btn:focus-visible{outline-color:#12303d}
    @media(min-width:601px){
      body.det .top>.vdd{grid-column:2;grid-row:1;align-self:start;margin:0;height:34px}
      body.det .top>.vdd .mdd-btn{height:34px;padding-top:0;padding-bottom:0}
      /* el panel derecho baja una fila (arranca a la altura de las tarjetas de la izquierda); el mínimo se reparte para no crecer más de lo estándar */
      body.det .top:has(>.vdd):has(>.dm-btns)>.cl{grid-row:2/4;min-height:412px}
      body.det .top.g[data-gm]:has(>.vdd):has(>.dm-btns) .car>.hero{grid-row:2/4}}
    ${cfg.vistaDD ? '@media(min-width:601px){header.hd nav.hd-mid{display:none}}' : ''}
    body.det .mdd-list{position:absolute;left:0;right:0;top:calc(100% + 4px);background:#fff;border:1px solid #cbd5e1;border-radius:8px;box-shadow:0 10px 26px rgba(18,48,61,.22);overflow:hidden}
    body.det .mdd-list[hidden]{display:none}
    body.det .mdd-list button{all:unset;box-sizing:border-box;display:block;width:100%;padding:8px 10px;font-size:13px;line-height:1.25;color:#12303d;cursor:pointer;text-align:left}
    body.det .mdd-list button+button{border-top:1px solid #e5e7eb}
    body.det .mdd-list button:hover{background:#f3f6fa}
    body.det .mdd-list button[aria-selected="true"]{background:#e8f0f6;font-weight:700}
    body.det .cl .list .tscroll{max-height:none;overflow:visible;border:0;border-radius:0}
    /* el listado es angosto (1/3 del ancho): columnas por porcentaje para que el nombre nunca quede en una tira de una letra */
    body.det .cl .list .tbl{font-size:12.5px}
    body.det .cl .list .tbl th,body.det .cl .list .tbl td{padding:6px 5px}
    body.det .cl .list .tbl .tp{width:26px;padding-left:2px;padding-right:2px}
    body.det .cl .list .tbl .tc{width:40%;min-width:78px}
    body.det .cl .list .tbl .tn{min-width:0;overflow-wrap:break-word;word-break:normal;hyphens:auto}
    body.det .cl .list .tbl .tc strong{font-size:13px}
    body.det .cl .list .tbl .tc small{font-size:11px;line-height:1.25}
    body.det .cl .list .tbl .tn small{font-size:11px;line-height:1.25}
    body.det .cl .list .tbl tr.trw:has(.tbn[aria-pressed="true"]) td,body.det .cl .list .tbl tr.trw:has(.tbn[aria-pressed="true"]) th{background:#e8f0f6}
    .vars .dlink{all:unset;cursor:pointer;color:#0b5c8a;font-weight:700;text-decoration:underline;text-underline-offset:2px}
    .vars .dlink:focus-visible{outline:2px solid #2563eb;outline-offset:2px}
    @media(max-width:600px){body.det .cl .mdd,body.det .vdd{display:none}}
    body.det .top.g[data-gm] .car>.hero .ttl{margin-top:2px}
    @media(max-width:600px){body.det .top.g[data-nn] .hero:not(.gr){grid-template-areas:"gm gm" "big big" "src src"!important}}
    /* la tabla de Nacional cede el alto que ocupan el título y los 4 botones de preguntas (~170 px) */
    body.det .top.g[data-gm]:not([data-gm="graf"]) .ctop .tscroll{max-height:max(200px,min(440px,calc(100dvh - 470px)))}
    @media(min-width:601px){
      /* escritorio: la tarjeta de la tabla toma el alto de la rejilla; título y botones fijos y la tabla ocupa el resto, con su propio scroll */
      body.det .top.g[data-gm]:not([data-gm="graf"]):has(>.dm-btns) .car>.ctop{display:flex;flex-direction:column;min-height:0;overflow:hidden}
      body.det .top.g[data-gm]:not([data-gm="graf"]) .ctop>:is(.ctt,.npreg){flex:none}
      body.det .top.g[data-gm]:not([data-gm="graf"]) .ctop .tbw{flex:1 1 auto;min-height:0;display:flex;flex-direction:column}
      body.det .top.g[data-gm]:not([data-gm="graf"]) .ctop .tscroll{flex:1 1 auto;min-height:120px;max-height:350px}}`;   /* 350 = 612 (alto estándar) − título, botones y pie */
    document.head.appendChild(st6); }
  if (cfg.general && !document.getElementById('avGenCss')) { const st0 = document.createElement('style'); st0.id = 'avGenCss'; st0.textContent = GEN_CSS; document.head.appendChild(st0); }

  // ---- Tarjetas de tendencia (cfg.general.tendencia): misma lógica que las cards del index ----
  // Pendiente mensual de Theil-Sen de los últimos n meses, en % por mes respecto al promedio; cifra con signo, flecha y color;
  // rango de meses y gráfica de barras + línea con el valor de cada mes y una flecha ▲/▼ bajo cada mes (frente al mes anterior).
  // cfg.general.tendencia = {n: 5, decPend: 1, bajaEsBuena: false}; la unidad y los decimales de cada tema salen de cfg.general.serie(x, max).
  const RANGO_MIN = 0.10;   // la escala Y nunca muestra menos del 10 % del promedio
  const T_MESES = {ene: 'Ene', feb: 'Feb', mar: 'Mar', abr: 'Abr', may: 'May', jun: 'Jun', jul: 'Jul', ago: 'Ago', sep: 'Sep', oct: 'Oct', nov: 'Nov', dic: 'Dic'};
  const tMes = m => { const s = String(m || '').trim(), k = s.slice(0, 3).toLowerCase(); return T_MESES[k] || (s ? s.charAt(0).toUpperCase() + s.slice(1, 3).toLowerCase() : '--'); };
  // Valor tal como se ve en la gráfica (redondeado a 'dec'): la pendiente respalda lo que se lee en pantalla
  const tVisto = (v, dec) => Number(v.toFixed(dec));
  const tFmt = (v, dec) => { let s = v.toFixed(dec); if (Number(s) === 0) s = s.replace('-', ''); if (dec === 0) s = s.replace(/\B(?=(\d{3})+(?!\d))/g, '.'); return s; };
  const tSent = (d, dec) => Math.abs(d) < Math.pow(10, -dec) / 2 ? 0 : (d > 0 ? 1 : -1);
  // Más es mejora (bajaEsBuena false): 'ok' si sube, 'mal' si baja; '' si no hay cambio
  const tClase = (s, bajaEsBuena) => (s === 0 || typeof bajaEsBuena !== 'boolean') ? '' : ((s < 0) === bajaEsBuena ? 'ok' : 'mal');
  function tTend(vals, dec) {
    const v = vals.map(x => tVisto(x, dec)), n = v.length, ym = v.reduce((a, b) => a + b, 0) / n, pend = [];
    for (let i = 0; i < n - 1; i++) for (let j = i + 1; j < n; j++) pend.push((v[j] - v[i]) / (j - i));
    const ord = pend.sort((a, b) => a - b), k = ord.length;
    return {m: k === 0 ? 0 : (k % 2 ? ord[Math.floor(k / 2)] : (ord[k / 2 - 1] + ord[k / 2]) / 2), ym};
  }
  function tEscalaY(vals, yTop, yBase) {
    const prom = vals.reduce((a, b) => a + b, 0) / vals.length;
    let min = Math.min(...vals), max = Math.max(...vals);
    if (max - min < Math.abs(prom) * RANGO_MIN) { const c = (max + min) / 2, h = Math.abs(prom) * RANGO_MIN / 2; min = c - h; max = c + h; }
    let base = min - (max - min) * 0.8;
    if (min >= 0) base = Math.max(0, base);
    const span = (max - base) || 1;
    return v => yBase - (v - base) / span * (yBase - yTop);
  }
  function tGrafico(vals, meses, dec, previo, bajaEsBuena, tono) {
    const W = 200, H = 98, yTop = 22, yBase = 70, yMes = 83, yFl = 95, bw = 24, cx = i => 22 + i * 39, y = tEscalaY(vals, yTop, yBase), f = n => n.toFixed(1), ult = vals.length - 1;
    const pts = vals.map((v, i) => [cx(i), y(v)]);
    const col = tono === 'ok' ? 'var(--gt-ok)' : tono === 'mal' ? 'var(--gt-mal)' : '';
    const barras = pts.map(p => `<rect class="g-bar" x="${f(p[0] - bw / 2)}" y="${f(p[1])}" width="${bw}" height="${f(yBase - p[1])}" rx="1.5"/>`).join('');
    const linea = `<polyline class="g-ln"${col ? ` style="stroke:${col}"` : ''} points="${pts.map(p => f(p[0]) + ',' + f(p[1])).join(' ')}"/>`;
    const puntos = pts.map((p, i) => `<circle class="g-pt${i === ult ? ' g-last' : ''}"${col ? ` style="stroke:${col}${i === ult ? ';fill:' + col : ''}"` : ''} cx="${f(p[0])}" cy="${f(p[1])}" r="${i === ult ? 4.2 : 3.2}"/>`).join('');
    const valores = pts.map((p, i) => `<text class="g-v" x="${f(p[0])}" y="${f(p[1] - 8)}">${tFmt(vals[i], dec)}</text>`).join('');
    const etiquetas = pts.map((p, i) => `<text class="g-m${i === ult ? ' g-last' : ''}" x="${f(p[0])}" y="${yMes}">${esc(tMes(meses[i]))}</text>`).join('');
    const flechas = vals.map((v, i) => {
      const ant = i === 0 ? previo : vals[i - 1], s = ant == null ? 0 : tSent(tVisto(v, dec) - tVisto(ant, dec), dec);
      return `<text class="g-ar ${tClase(s, bajaEsBuena) || 'nu'}" x="${f(cx(i))}" y="${yFl}">${s > 0 ? '▲' : s < 0 ? '▼' : '–'}</text>`;
    }).join('');
    return `<svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="xMidYMid meet" aria-hidden="true">${barras}<line class="g-eje" x1="4" x2="196" y1="${yBase}" y2="${yBase}"/>${linea}${puntos}${valores}${etiquetas}${flechas}</svg>`;
  }
  // Una tarjeta INDEPENDIENTE por tema (section.card con su propio título .head > h2): x = ítem de componentes, g = cfg.general, idx = posición en items()
  function tarjetaT(x, g, idx, emb) {   // emb: bloque embebido en el panel derecho de Panorama (div en vez de section, sin botón de detalle)
    const T = g.tendencia, N = T.n || 5, decPend = T.decPend != null ? T.decPend : 1, h = g.card(x, D);
    const filas = (x.serie_12m || []).map(p => ({mes: p.mes, v: p.valor == null ? NaN : parseFloat(p.valor)})), vent = filas.slice(-N), ser = vent.filter(r => !isNaN(r.v));
    const m = g.serie(x, Math.max(0, ...ser.map(r => r.v))), dec = m.dec, un = m.unidad || '';
    const cierra = emb ? '</div>' : '</section>';
    const abre = `<${emb ? 'div class="gt-card pn-tend"' : 'section class="card gt-card"'} data-lbl="${esc(h.nom)}" aria-label="${esc(h.nom)}">${emb === 'sh' ? '' : `<div class="head"><h2 class="gt-nm">${esc(h.nom)}</h2>${h.sub ? `<div class="gt-un">${esc(h.sub)}</div>` : ''}</div>`}`;
    // Botón transparente que cubre toda la tarjeta: al tocarla abre el detalle del tema (lo atiende el click global con data-e / data-v)
    const hit = al => emb ? '' : `<button type="button" class="gt-hit" data-e="${idx}" data-v="${g.dim}" aria-label="${esc(al)}" title="Ver ${esc(h.nom)} en detalle"></button>`;
    if (ser.length < 3) return `${abre}<div class="gt-rg">Sin datos suficientes</div>${hit(h.nom + ': sin datos suficientes')}${cierra}`;
    const ant = filas.length > N ? filas[filas.length - N - 1].v : NaN, previo = ser.length === vent.length && !isNaN(ant) ? ant : null;   // mes anterior al primero, para su flecha
    const vals = ser.map(r => r.v), meses = ser.map(r => r.mes), n = vals.length, t = tTend(vals, dec);
    const d = t.ym ? t.m / Math.abs(t.ym) * 100 : 0, txt = Math.abs(d).toFixed(decPend), r = Number(txt) * (d < 0 ? -1 : 1), s = tSent(r, decPend);
    const cifra = (s > 0 ? '+' : s < 0 ? '-' : '') + txt, flecha = s > 0 ? '↗' : s < 0 ? '↘' : '→', cc = tClase(s, T.bajaEsBuena);
    const rango = `${tMes(meses[0])}–${tMes(meses[n - 1])}`, ultimo = `${tFmt(vals[n - 1], dec)} ${un}`;
    return `${abre}<div class="gt-tend"><div class="gt-tl">Tendencia</div>`
      + `<div class="gt-big${cc ? ' ' + cc : ''}">${cifra}<span class="gt-pct">%</span><span class="gt-ar" aria-hidden="true">${flecha}</span></div>`
      + `<div class="gt-rg">${rango}</div></div>`
      + `<div class="gt-sp">${tGrafico(vals, meses, dec, previo, T.bajaEsBuena, cc)}</div>`
      + hit(`${h.nom}: tendencia mensual (${rango}) ${cifra} % por mes; último mes ${ultimo}. Ver detalle`) + cierra;
  }
  // Vista General con tendencia: solo las 3 tarjetas (sin tarjeta contenedora) en un grid, y una nota debajo
  function generalT(g, lst, todas, per) {
    $('#app').innerHTML = `
      <div class="top" id="top">
        <div class="carw">
          <div class="car gt-grid">${lst.map(x => tarjetaT(x, g, todas.indexOf(x))).join('')}</div>
          <p class="gt-note mute">${g.refHero ? g.refHero(D) + '<br>' : ''}${esc(`${per.etiqueta} · Fuente: ${D.fuente}`)}</p>
        </div>
      </div>`;
  }
  const TEND_CSS = `
  /* Cada tarjeta es una section.card: fondo, radio y sombra vienen de shell.css (.card) y el borde superior grueso de main section.card.
     Verde = mejora, rojo = deterioro, igual que el index (para el ámbar/gris de esta página: --gt-ok:var(--ok-txt); --gt-mal:var(--mal-txt)) */
  .gt-card{--gt-ok:#2E7D67;--gt-mal:#9E3B33;position:relative;box-sizing:border-box;height:auto;min-width:0;min-height:0;padding:14px 16px 10px;border:1px solid #d3dbe1;container-type:inline-size;transition:background .15s}
  .gt-card:hover{background:#f6f9fb}
  .gt-card .head{display:block;grid-area:nm;margin:0 0 4px;text-align:left}
  .gt-card .head h2{display:block;margin:0;text-align:left;font-size:1.05em;font-weight:700;line-height:1.2;visibility:visible}
  .gt-hit{position:absolute;inset:0;width:100%;height:100%;margin:0;padding:0;border:0;border-radius:inherit;background:transparent;cursor:pointer;z-index:2;appearance:none}
  .gt-hit:focus-visible{outline:2px solid #12303d;outline-offset:2px}
  .gt-tend{display:contents}
  .gt-un{grid-area:un;font-size:12px;font-weight:500;line-height:1.1;color:#8a9ea9;margin:2px 0 0;text-align:left}
  .gt-tl{grid-area:tl;font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#6f8695;line-height:1;text-align:center;margin-top:8px}
  .gt-big{grid-area:big;font-size:clamp(24px,17cqw,42px);font-weight:800;line-height:1;color:#12303d;white-space:nowrap;text-align:center;margin-top:4px}
  .gt-pct{font-size:.65em;font-weight:700;margin-left:1px}
  .gt-ar{font-size:.55em;margin-left:3px}
  .gt-big.ok{color:var(--gt-ok)} .gt-big.mal{color:var(--gt-mal)}
  .gt-rg{grid-area:rg;font-size:13px;font-weight:600;line-height:1.1;color:#4f6876;margin-top:3px;text-align:center;white-space:nowrap}
  .gt-sp{grid-area:sp;min-width:0;margin-top:12px}
  .gt-sp svg{display:block;width:100%;height:auto}
  .gt-sp .g-bar{fill:rgba(100,116,139,.14)}
  .gt-sp .g-eje{stroke:#dfe6eb;stroke-width:1}
  .gt-sp .g-ln{fill:none;stroke:#12303D;stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round}
  .gt-sp .g-pt{fill:#fff;stroke:#12303D;stroke-width:1.9}
  .gt-sp .g-pt.g-last{fill:#12303D}
  .gt-sp .g-v{font-size:11px;font-weight:800;fill:#12303d;text-anchor:middle;paint-order:stroke;stroke:#fff;stroke-width:3px;stroke-linejoin:round}
  .gt-sp .g-m{font-size:10.5px;font-weight:600;fill:#7b95a4;text-anchor:middle}
  .gt-sp .g-m.g-last{fill:#12303d;font-weight:800}
  .gt-sp .g-ar{font-size:8px;text-anchor:middle}
  .gt-sp .g-ar.ok{fill:var(--gt-ok)} .gt-sp .g-ar.mal{fill:var(--gt-mal)} .gt-sp .g-ar.nu{fill:#7b95a4}
  .gt-note{margin:12px 2px 0;font-size:.85em;line-height:1.3}
  /* Escritorio (> 600 px): 3 tarjetas independientes en un grid de 3 columnas con gap de 16 px, igual que el index; cada tarjeta en vertical */
  @media(min-width:601px){
    body[data-av-vista="gral"] .top .car.gt-grid{display:grid!important;grid-template-columns:repeat(3,minmax(0,1fr));gap:16px;align-items:stretch;height:auto!important;overflow:visible!important}
    body[data-av-vista="gral"] .top .car.gt-grid>.gt-card{display:flex;flex-direction:column;width:auto!important;max-width:none!important;margin:0!important}
    .gt-card .head{min-height:54px}}
  /* Celular (<= 600 px): sin carrusel; las 3 tarjetas independientes en una columna (gap 10 px), compactas: cifra a la izquierda y gráfica a la derecha */
  @media(max-width:600px){
    body[data-av-vista="gral"] .top .carw{height:auto!important;max-height:none!important;overflow:visible!important}
    body[data-av-vista="gral"] .top .car.gt-grid{display:grid!important;grid-template-columns:1fr;gap:8px;height:auto!important;overflow:visible!important;scroll-snap-type:none!important}
    body[data-av-vista="gral"] .top .car.gt-grid>.gt-card{display:grid;grid-template-columns:minmax(96px,36%) minmax(0,1fr);grid-template-areas:"nm nm" "un sp" "blk sp";column-gap:4px;align-content:start;width:100%!important;max-width:none!important;margin:0!important;padding:6px 10px 3px}
    .gt-card .head{display:contents}
    .gt-nm{grid-area:nm;margin:0 0 2px!important}
    .gt-card .head h2{font-size:13px;line-height:1.15}
    .gt-un{font-size:10.5px;margin:0!important}
    /* Bloque Tendencia (etiqueta + cifra + rango) centrado en horizontal y en vertical junto a la gráfica */
    .gt-tend{display:flex;flex-direction:column;align-items:center;justify-content:center;grid-area:blk;text-align:center;align-self:stretch;min-width:0}
    .gt-tl{font-size:9.5px;text-align:center;margin:0;align-self:auto}
    .gt-big{font-size:25px;text-align:center;margin:2px 0 0}
    .gt-rg{font-size:11px;text-align:center;margin:3px 0 0}
    .gt-sp{margin-top:0;align-self:center}
    .gt-sp svg{max-width:185px;margin:0 auto}
    .gt-note{margin-top:8px;font-size:.78em}}`;
  if (cfg.general && cfg.general.tendencia && !document.getElementById('avTendCss')) { const st3 = document.createElement('style'); st3.id = 'avTendCss'; st3.textContent = TEND_CSS; document.head.appendChild(st3); }

  // ---- Vista Panorama (cfg.panorama, opcional; pestaña data-vista="gral"): misma estructura que Por tema ----
  // Escritorio: panel derecho alto (tendencia de n meses + hallazgo panorama) y dos paneles anchos a la izquierda (cfg.panorama.graficas, una debajo de otra),
  // con los botones de tema (cfg.panorama.btn) sobre ellos. TODO sigue al botón elegido. Celular: una columna (botones, tendencia + hallazgo, gráficas).
  // cfg.panorama = {dim, orden, btn: {codigo: texto}, graficas: [{lbl, titulo, datos, anual, ov, req}], nota: (d, D) => texto}
  //   graficas[i].req (opcional) = clave del JSON que debe existir en el tema (p. ej. 'serie_trim'); si falta, se avisa en lugar de dibujar una gráfica vacía.
  // El hallazgo sale de D.hallazgos (grupo 'panorama', variable = código del tema; vista v4.16+).
  const PAN_CSS = `
  body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn{display:grid!important;flex-wrap:nowrap!important;grid-template-columns:minmax(0,1fr)!important;grid-template-rows:none!important;grid-template-areas:"btn" "der" "g1" "g2"!important;gap:6px!important;direction:ltr!important;align-items:start!important;align-content:start!important;height:auto!important;max-height:none!important;overflow:visible!important}
  body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn>*{direction:ltr!important;margin:0!important;min-width:0!important;width:auto!important;max-width:none!important;height:auto!important;max-height:none!important;box-sizing:border-box;align-self:auto!important}
  body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn>.pn-btns{grid-area:btn!important}
  body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn>#pnG1{grid-area:g1!important}
  body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn>#pnG2{grid-area:g2!important}
  body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn>.pn-der{grid-area:der!important}
  #app:has(>.top.pn){margin-top:0!important;padding-top:4px!important}
  body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn{margin:0!important;padding-top:0!important}
  /* Misma compactación y mismos márgenes de abajo que Por tema (.top.fx), para que Panorama no quede más alta */
  @media(min-width:601px){
    body:is([data-av-vista="gral"],[data-av-vista="comp"]) #app{padding-bottom:32px!important;box-sizing:border-box}
    body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn{margin-bottom:28px!important}
    body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn>#pnG1,body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn>#pnG2{padding-top:8px!important}
    body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn>#pnG1{padding-bottom:4px!important;min-height:0!important}
    body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn>#pnG2{padding-bottom:14px!important;overflow:visible!important;min-height:0!important}
    #pnG1>*:last-child,#pnG2>*:last-child,#pnG1 .gf,#pnG2 .gf,#pnG1 .gf>*:last-child,#pnG2 .gf>*:last-child{margin-bottom:0!important;padding-bottom:0!important}
    #pnG1 .head h2,#pnG2 .head h2{margin-top:0!important}
    #pnG1 .head,#pnG2 .head{padding-top:0!important}
    #pnG1 .head,#pnG2 .head{margin-bottom:2px}
    #pnG1 .gf,#pnG2 .gf{margin-top:0}
    #pnG2 svg{overflow:visible}
    .pn-der{padding:10px 14px;gap:8px}
    .pn-hall{padding:4px 0 4px 10px}
    .pn-hall h3{font-size:.98em;margin:0 0 3px}
    .pn-hall p{font-size:.92em;line-height:1.3}
    .pn-hk{margin:0 0 2px}}
  /* Botones de tema: un solo bloque segmentado (mismo lenguaje rectangular de la barra de pestañas), activo en azul oscuro con filo naranja */
  .pn-btns{display:flex;gap:0!important;flex-wrap:nowrap;border-radius:8px;overflow:hidden;background:#e3e9ed}
  body .pn-btns button{flex:1 1 0!important;min-width:0!important;height:34px;padding:0 10px!important;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;border:0!important;border-radius:0!important;background:transparent!important;color:#12303d!important;font-weight:600;box-shadow:inset 0 -3px 0 transparent;cursor:pointer;transition:background .15s}
  body .pn-btns button+button{border-left:1px solid rgba(18,48,61,.12)!important}
  body .pn-btns button:hover{background:rgba(18,48,61,.07)!important}
  body .pn-btns button[aria-pressed="true"]{background:#14303f!important;color:#fff!important;box-shadow:inset 0 -3px 0 #e0852a}
  .pn-der{display:flex;flex-direction:column;gap:12px;padding:14px 16px}
  .pn-der .pn-tend{border:0!important;padding:0!important;background:none!important;min-height:0;box-shadow:none}
  .pn-der .pn-tend .head{display:block!important;min-height:0!important;margin:0 0 4px}
  .pn-der .pn-tend .head h2{font-size:1.1em}
  .pn-der .pn-tend .gt-sp svg{max-width:none;margin:0}
  .pn-hall{border-left:4px solid #c9d4da;padding:6px 0 6px 12px}
  .pn-hall.sube{border-left-color:var(--ok,#2E7D67)} .pn-hall.baja{border-left-color:var(--mal,#9E3B33)}
  .pn-hk{font-size:12px;font-weight:700;letter-spacing:.08em;text-transform:uppercase;color:#6f8695;margin:0 0 4px}
  .pn-hall h3{margin:0 0 4px;font-size:1.02em;line-height:1.25}
  .pn-hall p{margin:0;line-height:1.35}
  .pn-note{margin:auto 0 0;font-size:.85em;line-height:1.3}
  @media(min-width:601px){
    body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn{grid-template-columns:minmax(0,2fr) minmax(0,1fr)!important;grid-template-rows:auto 1fr 1fr!important;grid-template-areas:"btn der" "g1 der" "g2 der"!important;gap:8px!important;align-items:stretch!important;min-height:612px}}
  @media(max-width:600px){body .pn-btns button{font-size:.95em;height:38px}}
  /* Por tema (.top.pn.tm): fila de gráfica según contenido, la lista de departamentos ocupa el resto y hace scroll; alto fijo = alto estándar */
  #tmDep{display:flex;flex-direction:column;min-height:0;overflow:hidden}
  #tmDep .fx-geo{margin-top:0;padding-top:0;border-top:0}
  .tm:not(.fx-vext) #tmDep #fxDep,.tm.fx-vext #tmDep #fxPais{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}
  #tmDep .fx-geo{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}
  #tmDep .fx-geo .gwrap{display:flex;flex-direction:column;flex:1 1 auto;min-height:0}
  .pn-der .fx-top2{grid-template-columns:minmax(0,1fr)!important;row-gap:12px;justify-items:start!important;text-align:left!important}
  .pn-der .fx-orig{width:100%}
  .tm-prev{margin-top:4px}
  .tm-pt{font-weight:700;font-size:.9em;line-height:1.25;color:#4b6171;padding:0 0 6px;border-bottom:1px solid #c9d4da}
  .tm-pr{display:grid;grid-template-columns:2.6em minmax(0,1fr) auto;gap:8px;align-items:baseline;padding:6px 0;border-bottom:1px solid #e1e7eb}
  .tm-pr .tm-m{color:#12303d}
  .tm-pr b{text-align:right;font-weight:700;color:#12303d}
  .tm-pr .tm-v{font-size:.92em;white-space:nowrap;font-variant-numeric:tabular-nums}
  .tm-pr .up{color:var(--ok,#2E7D67)} .tm-pr .dn{color:var(--mal,#9E3B33)}
  .pn-der .fx-big2{font-size:clamp(2rem,3vw,2.6rem)}
  .fx-dv{display:inline-flex;flex-direction:column;vertical-align:middle;margin-left:12px;font-style:normal;line-height:1.15}
  .fx-dv b{font-size:.4em;font-weight:700} .fx-dv small{font-size:.3em;font-weight:600;color:#6f8695}
  .fx-dv.up b{color:var(--ok,#2E7D67)} .fx-dv.dn b{color:var(--mal,#9E3B33)}
  @media(min-width:601px){
    body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn.tm{grid-template-rows:auto auto minmax(0,1fr)!important;grid-template-areas:"btn der" "g1 der" "g2 der"!important;height:612px!important;min-height:0!important;overflow:hidden!important}
    body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn.tm>#tmDep{grid-area:g2!important;min-height:0!important;overflow:hidden!important}
    body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn.tm>.pn-der{overflow:auto!important}
    #tmDep .fx-geo .glist{max-height:none!important;flex:1 1 auto;min-height:0;overflow-y:auto}}
  @media(max-width:600px){
    body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn.tm{grid-template-areas:"btn" "der" "g1" "g2"!important}
    body:is([data-av-vista="gral"],[data-av-vista="comp"]) .top.pn.tm>#tmDep{grid-area:g2!important}
    #tmDep .fx-geo .glist{max-height:300px}}`;
  if ((cfg.panorama || K.some(k => dims[k] && dims[k].fxMes)) && !document.getElementById('avPanCss')) { const sp = document.createElement('style'); sp.id = 'avPanCss'; sp.textContent = PAN_CSS; document.head.appendChild(sp); }
  let pnRz = null; window.addEventListener('resize', () => { clearTimeout(pnRz); pnRz = setTimeout(() => { if (cfg.panorama && st.vista === 'gral' && D && document.getElementById('pnDer')) panoramaPaint(); }, 150); });
  function panoramaRender() {
    const P = cfg.panorama, todas = items(P.dim), lst = (P.orden || []).map(k => todas.find(x => x.codigo === k)).filter(Boolean);
    if (!lst.length) { $('#app').innerHTML = '<div class="card err">Sin datos para Panorama.</div>'; return; }
    const act = st.sel[P.dim] && lst.includes(st.sel[P.dim].d) ? st.sel[P.dim].d : lst[0];
    st.sel[P.dim] = entSerie(P.dim, act);
    const btn = lst.map(x => `<button type="button" data-pn="${esc(x.codigo)}" aria-pressed="${x === act}">${esc((P.btn || {})[x.codigo] || x.nombre)}</button>`).join('');
    $('#app').innerHTML = `
      <div class="top pn" id="top">
        <div class="gtabs pn-btns" id="pnBtns" role="group" aria-label="Tema">${btn}</div>
        <section class="card cg" id="pnG1" aria-label="${esc(P.graficas[0].lbl)}"></section>
        <section class="card cg" id="pnG2" aria-label="${esc(P.graficas[1].lbl)}"></section>
        <section class="card pn-der" id="pnDer" aria-label="Tendencia y hallazgo"></section>
      </div>`;
    panoramaPaint();
  }
  function panoramaPaint() {
    const P = cfg.panorama, g = cfg.general, s = cur(), d = s.d;
    document.querySelectorAll('#pnBtns [data-pn]').forEach(b => b.setAttribute('aria-pressed', b.dataset.pn === d.codigo));
    // Cada gráfica se pinta y, en escritorio, si la tarjeta quedó más alta que su contenido (la fila de la rejilla se estira), el sobrante se
    // reparte en la altura de la gráfica en lugar de dejarlo como hueco blanco debajo de la leyenda.
    const pintaG = (id, gr, extra) => { const el = $(id); if (!el) return;
      el.innerHTML = gr.req && d[gr.req] === undefined
        ? `<div class="head"><h2><span class="serTx">${esc(gr.lbl)}</span></h2></div><p class="mute">Falta <b>${esc(gr.req)}</b> en el JSON: despliega la vista actualizada (v4.17) y vuelve a generar el archivo.</p>`
        : trayBody(extra ? Object.assign({}, gr, {ov: Object.assign({}, gr.ov, {alto: ((gr.ov && gr.ov.alto) || 190) + extra})}) : gr);
      el.dataset.lbl = gr.lbl; return el; };
    const holgura = el => { const k = el.lastElementChild; if (!k) return 0; const r = el.getBoundingClientRect(), cs = getComputedStyle(el);
      return Math.floor(r.height - (k.getBoundingClientRect().bottom - r.top) - parseFloat(cs.paddingBottom || 0)); };
    [['#pnG1', P.graficas[0]], ['#pnG2', P.graficas[1]]].forEach(([id, gr]) => { const el = pintaG(id, gr, 0);
      if (el && window.matchMedia('(min-width:601px)').matches) { const h = holgura(el); if (h > 6) pintaG(id, gr, Math.min(h - 2, 150)); } });
    const tend = g && g.tendencia ? tarjetaT(d, g, items(P.dim).indexOf(d), 'sh') : '', h0 = g && g.card ? g.card(d, D) : null,
      cab = h0 ? `<div class="gt-card pn-tend"><div class="head"><h2 class="gt-nm">${esc(h0.nom)}</h2>${h0.sub ? `<div class="gt-un">${esc(h0.sub)}</div>` : ''}</div></div>` : '';
    const hz = (D.hallazgos || []).find(h => h.grupo === 'panorama' && h.variable === d.codigo),
      cl = hz ? (/_(alt[ao]|sube)$/.test(hz.tipo) ? 'sube' : /_baj[ao]$/.test(hz.tipo) ? 'baja' : '') : '',
      nota = typeof P.nota === 'function' ? P.nota(d, D) : P.nota || '';
    // El título del hallazgo repite el tema ("Cocaína: baja este año..."): ya está arriba del panel, así que se quita el prefijo hasta los dos puntos y se deja la frase con mayúscula inicial
    const sinTema = t => { const r = String(t || '').replace(/^[^:]{1,45}:\s*/, ''); return r.charAt(0).toUpperCase() + r.slice(1); };
    // Orden: título del tema, hallazgo panorama, tendencia de 5 meses y, al pie, periodo y fuente
    $('#pnDer').innerHTML = `${cab}${hz ? `<div class="pn-hall ${cl}"><div class="pn-hk">Panorama</div><h3>${esc(sinTema(hz.titulo))}</h3><p>${esc(hz.textoNm === false ? hz.texto : nm(hz.texto))}</p></div>` : ''}${tend}${nota ? `<p class="ref pn-note">${nota}</p>` : ''}`;
  }

  function general() {
    const g = cfg.general, per = D.periodo, todas = items(g.dim);
    const ts = (g.orden || []).map(k => todas.find(x => x.codigo === k)).filter(Boolean), lst = ts.length ? ts : ord(g.dim);
    if (g.tendencia) return generalT(g, lst, todas, per);
    const NM = 5;   // meses que muestra la mini-gráfica (los últimos NM, incluido el actual)
    // Mini-gráfica de un tema: barras y línea de tendencia de los últimos NM meses (incluido el actual), con su propia escala
    const mini = (x, m) => { const d = (x.serie_12m || []).slice(-NM).filter(p => p.valor != null); if (d.length < 2) return '';
      const W = 200, H = 130, T = 26, B = 22, mxv = Math.max(...d.map(p => p.valor), 1e-9), slot = W / d.length, bw = Math.min(30, slot * .62), y = v => T + (H - T - B) * (1 - v / mxv), cx = i => (i + .5) * slot;
      const bars = d.map((p, i) => { const last = i === d.length - 1, yv = y(p.valor);
        return `<g><title>${esc(p.mes)} ${p.anio}: ${fmt(p.valor, m.dec)} ${esc(m.unidad || '')}</title>`
          + `<rect x="${cx(i) - bw / 2}" y="${yv}" width="${bw}" height="${Math.max(0, H - B - yv)}" rx="2" fill="${last ? '#5f8da3' : '#cfdce3'}"/>`
          + `<text class="xl" x="${cx(i)}" y="${H - 6}" text-anchor="middle">${esc(String(p.mes).slice(0, 3))}</text></g>`; }).join('');
      // Línea de tendencia sobre el tope de las barras, con un punto por mes y el valor encima; el mes actual con el punto relleno
      const linea = `<polyline points="${d.map((p, i) => `${cx(i)},${y(p.valor)}`).join(' ')}" fill="none" stroke="#12303d" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round"/>`
        + d.map((p, i) => `<circle cx="${cx(i)}" cy="${y(p.valor)}" r="${i === d.length - 1 ? 4.2 : 3}" fill="${i === d.length - 1 ? '#12303d' : '#fff'}" stroke="#12303d" stroke-width="2"/><text class="v" x="${cx(i)}" y="${y(p.valor) - 9}" text-anchor="middle">${fmt(p.valor, m.dec)}</text>`).join('');
      return `<svg class="gk-mini" viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(m.nombre)}: últimos ${NM} meses"><line x1="0" y1="${H - B}" x2="${W}" y2="${H - B}" stroke="#dfe6ea" stroke-width="1.5"/>${bars}${linea}</svg>`; };
    const celdas = lst.map((x, j) => { const h = g.card(x, D), m = g.serie(x, Math.max(0, ...(x.serie_12m || []).slice(-NM).map(p => p.valor || 0)));
      return `<div class="gk-col"><button type="button" class="gk" data-e="${todas.indexOf(x)}" data-v="${g.dim}" title="Ver ${esc(h.nom)} en detalle"><span class="gn">${esc(h.nom)}</span>`
        + `<div class="big">${h.big}${h.unit ? `<span>${esc(h.unit)}</span>` : ''}</div>`
        + `${h.ref ? `<small class="mute">${esc(h.ref)}</small>` : ''}</button>${mini(x, m)}</div>`; }).join('');
    $('#app').innerHTML = `
      <div class="top" id="top">
        <div class="cnav" id="cnav"></div>
        <div class="carw"><div class="car">
          <section class="card hero" id="hero" data-lbl="General" aria-label="General">
            <div class="kick kv"><span class="kk">General</span><span class="kc">${esc(per.mes_nombre)}</span></div>
            <div class="ttl">${esc(per.mes_nombre)}</div>
            <p class="mute gk-sub">Últimos ${NM} meses, hasta ${esc(per.mes_nombre)}</p>
            <div class="gk-wrap"><div class="gk-w">${celdas}</div></div>
            <small class="mute src">${g.refHero ? g.refHero(D) + '<br>' : ''}${esc(`${per.etiqueta} · Fuente: ${D.fuente}`)}</small>
          </section>
        </div></div>
      </div>`;
    carNav(true);
  }

  // dims[v].combo (opcional): sin panel de tema. Requiere dims[v].graficas (al menos 2).
  // Tarjeta superior = pestañas [graficas listadas en dims[v].arriba | hijos (n) | hijos2 (n)]; la primera de arriba es la activa al abrir.
  // Tarjeta inferior = la gráfica dims[v].abajo. Por defecto (sin arriba / abajo): arriba = [0] y abajo = 1.
  // El titulo de una gráfica puede devolver [texto, subtexto]: el subtexto se dibuja debajo del título.
  const esCombo = () => !!(dims[st.vista] && dims[st.vista].combo);
  function comboIdx(c) {
    const n = (c.graficas || []).length, ok = i => Number.isInteger(i) && i >= 0 && i < n;
    const top = (Array.isArray(c.arriba) ? c.arriba : [0]).filter(ok);
    return {top: top.length ? top : [0], low: ok(c.abajo) ? c.abajo : 1};
  }
  function comboPaint() {
    const s = cur(), c = dims[s.tipo], d = s.d, gs = c.graficas, ix = comboIdx(c), hj = !!c.hijos, hj2 = !!c.hijos2 && c.hijos2.get(d).length > 0;
    const nH = hj ? c.hijos.get(d).length : 0, n2 = hj2 ? c.hijos2.get(d).length : 0, lb = hj ? hlab(c.hijos, d) : '', lb2 = c.hijos2 ? hlab(c.hijos2, d) : '';
    const topK = ix.top.map(i => 'g' + i);
    let ct = st.ctab === 'serie' ? topK[0] : st.ctab || topK[0];   // 'serie' = pestaña por defecto (se reinicia al cambiar de vista o de elemento)
    if (!topK.includes(ct) && !(ct === 'hijos' && hj) && !(ct === 'mun' && hj2)) ct = topK[0]; st.ctab = ct;
    // x = texto, o [texto, subtexto] (el subtexto va debajo, p. ej. los meses comparados)
    const ttl = x => { const [t, sub] = Array.isArray(x) ? x : [x];
      return `<div class="head"><h2><span class="serTx">${esc(t)}</span></h2></div>` + (sub ? `<p class="ref" style="margin:2px 0 6px;font-size:13px">${esc(sub)}</p>` : ''); };
    const gx = g => ttl(typeof g.titulo === 'function' ? g.titulo(D, s) : g.titulo) + graf(g.datos(d) || [], !!g.mm, 'ent', !!g.anual, g.ov);
    $('#cTabs').innerHTML = ix.top.map(i => `<button data-ctab="g${i}" aria-pressed="${ct === 'g' + i}">${esc(gs[i].lbl)}</button>`).join('')
      + (hj ? `<button data-ctab="hijos" aria-pressed="${ct === 'hijos'}">${lb}${nH ? ` (${nH})` : ''}</button>` : '')
      + (hj2 ? `<button data-ctab="mun" aria-pressed="${ct === 'mun'}">${lb2} (${n2})</button>` : '');
    $('#cTopB').innerHTML = ct === 'hijos' ? ttl(`${lb}${nH ? ` (${nH})` : ''}`) + hijosHtml(d, c)
      : ct === 'mun' ? ttl(`${lb2} (${n2})`) + hijosHtml(d, c, c.hijos2)
      : gx(gs[+ct.slice(1)]);
    $('#cLowB').innerHTML = gx(gs[ix.low]);
    carNav(true);
  }

  // ---- Vista con foco (dims[v].foco, opcional): reorganiza el detalle en 3 bloques ----
  //  1) Selector de elemento (tarjeta derecha en escritorio): cada uno con su tendencia mensual de los últimos n meses (Theil-Sen, misma lógica de General).
  //  2) Foco del mes (tarjeta superior izquierda): dim.foco(x, D) => {kick, kc, ttl, big, unit, filas, src}; debajo, dim.hijos y dim.hijos2 (solo los que traen elementos).
  //  3) Trayectoria temporal (tarjeta inferior izquierda): pestañas = dim.graficas en el orden dim.tray (la primera está activa al abrir).
  //  dim.orden fija el orden del selector; dim.selSub(x) = unidad bajo el nombre; dim.selNota(D) = nota al pie del selector. En celular: selector, foco y trayectoria, en una columna.
  const esFoco = () => !!(dims[st.vista] && dims[st.vista].foco);
  function tendInfo(x) {
    const g = cfg.general; if (!g || !g.tendencia || !g.serie) return null;
    const T = g.tendencia, N = T.n || 5, decPend = T.decPend != null ? T.decPend : 1;
    const ser = (x.serie_12m || []).map(p => ({mes: p.mes, v: p.valor == null ? NaN : parseFloat(p.valor)})).slice(-N).filter(r => !isNaN(r.v));
    if (ser.length < 3) return null;
    const vals = ser.map(r => r.v), n = vals.length, dec = g.serie(x, Math.max(0, ...vals)).dec, t = tTend(vals, dec);
    const d = t.ym ? t.m / Math.abs(t.ym) * 100 : 0, txt = Math.abs(d).toFixed(decPend), r = Number(txt) * (d < 0 ? -1 : 1), s = tSent(r, decPend);
    return {cifra: (s > 0 ? '+' : s < 0 ? '-' : '') + txt, flecha: s > 0 ? '↗' : s < 0 ? '↘' : '→', cc: tClase(s, T.bajaEsBuena), rango: `${tMes(ser[0].mes)}–${tMes(ser[n - 1].mes)}`, n};
  }
  function focoRender() {
    if (dims[st.vista].fxMes) return temaRender();
    const v = st.vista, c = dims[v], its = ord(v), todas = items(v), sel = st.sel[v].d, N = (cfg.general && cfg.general.tendencia && cfg.general.tendencia.n) || 5;
    const tds = its.map(tendInfo), rg = (tds.find(Boolean) || {}).rango;
    const opts = its.map((x, i) => { const t = tds[i], sub = c.selSub ? c.selSub(x) : '';
      // dim.selLimpio (opcional): cápsula simple = título arriba; debajo, rango y tendencia. Sin número ni unidad
      if (c.selLimpio) return `<button type="button" class="fx-opt fx-lim" data-e="${todas.indexOf(x)}" data-v="${v}" aria-pressed="${x === sel}" title="Ver ${esc(c.nom(x))}">
        <span class="fx-nm"><b>${esc(c.nom(x))}</b></span>
        <span class="fx-tr">${t ? `<small>${esc(t.rango)}</small><b class="${t.cc}">${t.cifra}%/mes ${t.flecha}</b>` : '<small>Sin datos suficientes</small>'}</span></button>`;
      return `<button type="button" class="fx-opt" data-e="${todas.indexOf(x)}" data-v="${v}" aria-pressed="${x === sel}" title="Ver ${esc(c.nom(x))}">
        <span class="fx-rk">${i + 1}</span>
        <span class="fx-nm"><b>${esc(c.nom(x))}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>
        <span class="fx-tr">${t ? `<b class="${t.cc}">${t.cifra}%/mes ${t.flecha}</b><small>${esc(t.rango)}</small>` : '<small>Sin datos suficientes</small>'}</span></button>`; }).join('');
    const nota = typeof c.selNota === 'function' ? c.selNota(D) : c.selNota || '';
    $('#app').innerHTML = `
      <div class="top fx${c.fxTop != null ? ' fx-m' : ''}" id="top">
        <section class="card fx-sel" id="fxSel" data-lbl="${esc(tit0(c))}" aria-label="${esc(tit0(c))}">
          ${c.fxTop != null ? '<div class="tabs htabs gtabs fx-tabs" id="fxVtabs" role="group" aria-label="Vista del panel"></div>' : ''}
          <div class="head"><h2>${esc(tit0(c))}</h2>${c.selLimpio ? '<div class="fx-cols mute"><small>Periodo</small><small>Tendencia</small></div>' : `<small class="mute">Tendencia mensual${rg ? ` · últimos ${N} meses (${esc(rg)})` : ''}</small>`}</div>
          ${c.fxTop != null ? `<div class="fx-pick"><span class="fx-pickT" id="fxPickT"></span><select id="fxSelect" aria-label="${esc(c.una)}">${its.map((x, i) => { const t = tds[i], nm = c.nomCorto ? c.nomCorto(x) : c.nom(x); return `<option value="${todas.indexOf(x)}">${esc(nm)}${t ? ` · ${t.cifra}%/mes ${t.flecha}` : ''}</option>`; }).join('')}</select></div>` : ''}
          <div class="fx-opts" role="group" aria-label="${esc(c.una)}">${opts}</div>
          ${nota ? `<p class="ref fx-note">${nota}</p>` : ''}
        </section>
        ${c.fxTop != null ? '<div class="tabs htabs gtabs fx-tabs fx-tabsm" id="fxVtabsM" role="group" aria-label="Vista del panel"></div>' : ''}
        <section class="card fx-foco" id="fxFoco" aria-label="${c.fxTop != null ? 'Últimos 12 meses y foco del mes' : 'Foco del mes'}">${c.fxTop != null
          ? `<div id="fxV12" hidden></div><div id="fxVmes"><div class="fx-hero2" id="fxHero"></div><div id="fxGeo"></div><div id="fxDep"></div><div id="fxPais"></div></div>`
          : `<div class="${c.focoLimpio ? 'fx-hero2' : 'hero fx-hero'}" id="fxHero"></div><div id="fxGeo"></div>`}</section>
        <section class="card cg fx-tray" id="fxTray" aria-label="${c.fxTop != null ? PM.card : 'Trayectoria temporal'}">${c.fxTop != null ? '' : '<div class="head"><h2 class="fx-th">Trayectoria temporal</h2></div>'}${c.fxTop != null ? '' : '<div class="tabs htabs gtabs fx-tabs" id="fxTabs" role="group" aria-label="Trayectoria temporal"></div>'}<div id="fxTrayB"></div></section>
      </div>`;
  }
  // ---- Por tema con dim.fxMes (opcional): misma estructura que Panorama ----
  // Izquierda: botones de tema + gráfica de "Mismo mes por año" (X.graf) + lista de departamentos (con scroll; la vista no supera el alto estándar).
  // Derecha (panel alto): cifra grande del mes y Colombia/Exterior (lo pinta focoPaint en #fxHero). Los botones usan data-e/data-v como el resto del motor.
  // dim.fxMes = {graf: {lbl, titulo, datos, anual, ov}}; las etiquetas de los botones salen de cfg.panorama.btn (o nomCorto/nom)
  function temaRender() {
    const v = st.vista, c = dims[v], P = cfg.panorama || {}, its = ord(v), todas = items(v), sel = st.sel[v].d;
    const btn = its.map(x => `<button type="button" data-e="${todas.indexOf(x)}" data-v="${v}" aria-pressed="${x === sel}" title="Ver ${esc(c.nom(x))}">${esc((P.btn || {})[x.codigo] || (c.nomCorto ? c.nomCorto(x) : c.nom(x)))}</button>`).join('');
    $('#app').innerHTML = `
      <div class="top pn tm" id="top">
        <div class="gtabs pn-btns" id="fxSel" role="group" aria-label="${esc(c.una)}">${btn}</div>
        <section class="card cg" id="pnG1" aria-label="${esc(c.fxMes.graf.lbl)}"></section>
        <section class="card tm-dep" id="tmDep" aria-label="Departamentos"><div id="fxDep"></div><div id="fxPais"></div></section>
        <section class="card pn-der" id="fxFoco" aria-label="Foco del mes"><div class="fx-hero2" id="fxHero"></div><div id="tmPrev"></div><div id="fxGeo"></div></section>
      </div>`;
  }
  function temaChart() {
    const s = cur(), X = dims[s.tipo].fxMes, el = $('#pnG1'); if (!el || !X) return;
    el.innerHTML = trayBody(X.graf); el.dataset.lbl = X.graf.lbl;
    const pv = $('#tmPrev'); if (pv) pv.innerHTML = X.prev ? X.prev(s.d, D) : '';   // X.prev(d, D): lista de meses anteriores bajo la cifra grande
  }
  function focoPaint() {
    const s = cur(), v = st.vista, c = dims[v], d = s.d, h = c.foco(d, D);
    document.querySelectorAll('#fxSel [data-e]').forEach(b => b.setAttribute('aria-pressed', items(v)[b.dataset.e] === d));
    const fxs = $('#fxSelect'); if (fxs) { fxs.value = String(items(v).indexOf(d)); const pt = $('#fxPickT'); if (pt && fxs.selectedOptions[0]) pt.textContent = fxs.selectedOptions[0].textContent; }
    $('#fxFoco').classList.remove('fx-vpais', 'fx-vext'); { const tp0 = $('#top'); if (tp0 && tp0.classList.contains('tm')) tp0.classList.remove('fx-vpais', 'fx-vext'); }   // al cambiar de tema se vuelve a la vista normal de cifras
    // Desglose geográfico: solo los que traen elementos (sin listas ni pestañas vacías)
    // Encabezado del listado. hj.unidad y hj.subCab (opcionales; texto o (d, D) => texto) van a la derecha, encima de la columna de valores (cifra / segunda línea),
    // para no repetirlos en cada fila. hj.conteo === false oculta el "(n)" del título
    const cab = (hj, t, n) => { const v = k => hj && (typeof hj[k] === 'function' ? hj[k](d, D) : hj[k]), cols = [v('unidad'), v('subCab')].filter(Boolean),
        cnt = hj && hj.conteo === false ? '' : ` <small class="mute">(${n})</small>`;
      return cols.length ? `<h3 class="fx-h fx-hrow"><span>${esc(t)}${cnt}</span><span class="fx-hc">${cols.map(x => `<b>${esc(x)}</b>`).join('')}</span></h3>` : `<h3 class="fx-h">${esc(t)}${cnt}</h3>`; };
    const geo = (hj, xc = '') => { if (!hj) return ''; const n = hj.get(d).length; if (!n) return '';
      const t = typeof hj.titulo === 'function' ? hj.titulo(d) : hj.titulo || hlab(hj, d);
      return `<div class="fx-geo${xc}">${cab(hj, t, n)}${hijosHtml(d, c, hj)}</div>`; };
    // dim.focoLimpio (opcional): título "Mes - Tema"; cifra del mes a la izquierda y, enfrente, las comparativas (h.cmp); markup y estilos propios (no dependen de shell.css)
    if (c.focoLimpio) {
      const nPais = c.hijos2 ? c.hijos2.get(d).length : 0, xt = c.fxTop != null, xn = c.fxExt || 'Exterior';
      // Con fxTop: la tarjeta 'Exterior' (c.fxExt) solo aparece si tiene valor (o.val > 0) y, si hay países, ES el botón que cambia la lista de abajo entre Departamentos y Países
      const xc = c.fxCol || 'Colombia', hs = c.hijos ? c.hijos.get(d) : [];
      // 'Tiene valor' = número > 0. Se descartan 0, null/undefined, '' (vacío), NaN y texto no numérico
      const conVal = v => v != null && String(v).trim() !== '' && Number(v) > 0;
      // Colombia y Exterior son selectores simétricos SOLO si Exterior tiene valor (y hay países que listar): Colombia -> Departamentos (por defecto), Exterior -> Países del exterior.
      const extVal = hs.some(o => o.nombre === xn && conVal(o.val)), extOk = xt && nPais > 0 && extVal;
      // Con fxTop y sin valor en Exterior, Colombia repetiría la cifra total que ya se ve arriba: no se muestra ninguna tarjeta de origen (ni Colombia ni Exterior)
      const orig = (xt && !extVal ? [] : hs).map(o => {
        const inner = `<span class="mute">${esc(o.nombre)}</span><b>${o.valTxt}</b><small>${o.sub || ''}</small>`;
        if (extOk && o.nombre === xn) return `<button type="button" class="fx-o fx-o-btn" data-xsel="ext" aria-pressed="false" aria-controls="fxPais" title="Ver países del exterior" aria-label="${esc(o.nombre)}: ver países del exterior">${inner}</button>`;
        if (extOk && o.nombre === xc) return `<button type="button" class="fx-o fx-o-btn" data-xsel="col" aria-pressed="true" aria-controls="fxDep" title="Ver departamentos" aria-label="${esc(o.nombre)}: ver departamentos">${inner}</button>`;
        return `<div class="fx-o">${inner}</div>`; }).join('');
      $('#fxHero').innerHTML = `<div class="fx-thead"><h3 class="fx-t2">${esc(h.ttl)}</h3>${nPais && !xt ? `<button type="button" class="fx-back" data-pback hidden>← Volver a ${esc(h.kick || 'el mes')}</button>` : ''}</div>
        <div class="fx-top2"><div class="fx-big2">${h.big}${h.dv && h.dv.v != null ? `<em class="fx-dv ${cls(h.dv.v)}"><b>${flecha(h.dv.v)} ${sg(h.dv.v, 1)} %</b><small>vs. ${esc(h.dv.l)}</small></em>` : ''}${h.unit ? `<span>${esc(h.unit)}</span>` : ''}</div>
          ${orig ? `<div class="fx-orig" role="group" aria-label="${esc(c.hijos && typeof c.hijos.titulo === 'function' ? c.hijos.titulo(d) : 'Origen')}">${orig}</div>` : ''}</div>`;
    } else
    $('#fxHero').innerHTML = `<div class="kick kv"><span class="kk">${esc(h.kick)}</span><span class="kc">${esc(h.kc || h.ttl)}</span></div>
      <div class="ttl">${esc(h.ttl)}</div>
      <div class="big">${h.big}${h.unit ? `<span>${h.unit}</span>` : ''}</div>
      <div class="vars">${h.filas}</div>
      <small class="mute src">${esc(h.src || '')}</small>`;
    // dim.focoLimpio: la lista de países (hijos2) va colapsada con botón; sin países no hay botón ni lista
    const geoPais = hj => { if (!hj) return ''; const n = hj.get(d).length; if (!n) return '';
      const t = typeof hj.titulo === 'function' ? hj.titulo(d) : hj.titulo || hlab(hj, d), lb = t.charAt(0).toLowerCase() + t.slice(1);
      return `<div class="fx-geo fx-pais"><button type="button" class="fx-tog" data-ptog="${esc(lb)}" data-n="${n}" aria-expanded="false" aria-controls="fxPaisBody">Ver ${esc(lb)} (${n})</button>
        <div class="fx-pais-body" id="fxPaisBody" hidden>${hijosHtml(d, c, hj)}</div></div>`; };
    $('#fxGeo').innerHTML = c.focoLimpio ? (c.fxTop != null ? '' : geoPais(c.hijos2)) : geo(c.hijos) + geo(c.hijos2);
    // dim.fxDep (opcional) = {label, titulo, get: (d, D) => filas, nota}: desglose por departamento del mes (solo en el panel del mes, con fxTop)
    const px = $('#fxPais');   // lista de países del exterior (se ve al tocar la tarjeta Exterior; reemplaza a Departamentos)
    if (px) { const np = c.hijos2 ? c.hijos2.get(d).length : 0, t = np && (typeof c.hijos2.titulo === 'function' ? c.hijos2.titulo(d) : c.hijos2.titulo || hlab(c.hijos2, d));
      px.innerHTML = np ? `<div class="fx-geo">${cab(c.hijos2, t, np)}${hijosHtml(d, c, c.hijos2)}</div>` : ''; }
    const dp = $('#fxDep');
    if (dp) dp.innerHTML = c.fxDep ? geo({...c.fxDep, get: x => c.fxDep.get(x, D)}) + (c.fxDep.nota ? `<p class="ref fx-note">${typeof c.fxDep.nota === 'function' ? c.fxDep.nota(d, D) : c.fxDep.nota}</p>` : '') : '';
    $('#fxFoco').dataset.lbl = 'Foco';
    if (c.fxMes) { temaChart(); fxAlign(); return; }   // Por tema con dim.fxMes: sin pestañas ni trayectoria; gráfica de mismo mes
    focoTop(h);
    focoTray();
    fxAlign();
  }
  // Las columnas del encabezado quedan justo encima de los valores: se descuenta el ancho de la barra de desplazamiento (si la hay) y el padding de la fila
  function fxAlign() {
    document.querySelectorAll('#fxFoco .fx-geo').forEach(g => { const l = g.querySelector('.glist'), hc = g.querySelector('.fx-hc');
      if (l && hc && l.offsetParent) hc.style.paddingRight = (6 + l.offsetWidth - l.clientWidth) + 'px'; });
  }
  // Panel superior con pestañas (dim.fxTop = índice de la gráfica de 12 meses en dim.graficas): [Últimos 12 meses | <Mes>]; abre en 12 meses
  const trayBody = (g, sinTit) => { const s = cur(), d = s.d, t = typeof g.titulo === 'function' ? g.titulo(D, s) : g.titulo, [tt, sub] = Array.isArray(t) ? t : [t];
    // sinTit: la pestaña ya nombra la gráfica; solo queda la referencia breve (unidad)
    return (sinTit ? '' : `<div class="head"><h2><span class="serTx">${esc(tt)}</span></h2></div>`) + (sub ? `<p class="ref" style="margin:${sinTit ? '0 0 4px' : '2px 0 6px'};font-size:13px">${esc(sub)}</p>` : '')
      + graf(g.datos(d, D) || [], !!g.mm, 'ent', !!g.anual, typeof g.ov === 'function' ? g.ov(d) : g.ov); };
  function focoTop(h) {
    const s = cur(), c = dims[s.tipo]; if (c.fxTop == null) return;
    const g = c.graficas[c.fxTop], v = st.fxv === 'mes' ? 'mes' : '12m';
    // dim.fxTrayLbl (opcional): nombre del botón principal de la trayectoria (p. ej. 'Trayectoria'); el otro botón es el mes. Con él, la gráfica de 12 meses conserva su título
    const fvb = [['12m', c.fxTrayLbl || g.lbl], ['mes', (h && h.kick) || 'Mes']].map(([k, l]) => `<button type="button" data-fvt="${k}" aria-pressed="${k === v}">${esc(l)}</button>`).join('');
    $('#fxVtabs').innerHTML = fvb; const fvm = $('#fxVtabsM'); if (fvm) fvm.innerHTML = fvb;
    const g2 = c.fxTray != null && c.fxTray !== c.fxTop ? c.graficas[c.fxTray] : null;
    // Celular: las dos gráficas de trayectoria van en un carrusel dentro de esta tarjeta (la tarjeta inferior se oculta por CSS); en escritorio solo se ve la primera
    $('#fxV12').innerHTML = g2 ? `<div class="fx-rail"><div class="fx-slide">${trayBody(g, !c.fxTrayLbl)}</div><div class="fx-slide fx-slide2">${trayBody(g2)}</div></div>
      <div class="fx-dots" role="group" aria-label="Gráficas">${[g, g2].map((x, i) => `<button type="button" data-fxd="${i}" aria-label="${esc(x.lbl)}" aria-current="${i === 0}"></button>`).join('')}</div>` : trayBody(g, !c.fxTrayLbl);
    const fr = $('#fxV12 .fx-rail'); if (fr) fr.addEventListener('scroll', fxDots, {passive: true});
    $('#fxV12').hidden = v !== '12m'; $('#fxVmes').hidden = v !== 'mes'; fxDots();
    // Trayectoria = 12 meses (arriba) + la gráfica inferior fija (debajo); en el mes, la tarjeta inferior se oculta
    if (c.fxTrayLbl) { $('#fxTray').style.display = v === '12m' ? '' : 'none'; const tp = $('#top'); if (tp) tp.classList.toggle('fx-sin-tray', v !== '12m'); }
  }
  // Puntos del carrusel de trayectoria (celular, Por tema)
  function fxDots() {
    const r = $('#fxV12 .fx-rail'), ds = document.querySelectorAll('#fxV12 .fx-dots button'); if (!r || !ds.length) return;
    const k = r.children.length > 1 ? r.children[1].offsetLeft - r.children[0].offsetLeft : r.clientWidth, i = Math.max(0, Math.min(ds.length - 1, Math.round(r.scrollLeft / (k || 1))));
    ds.forEach((b, j) => b.setAttribute('aria-current', j === i));
  }
  function focoTray() {
    const s = cur(), c = dims[s.tipo], d = s.d, gs = c.graficas;
    if (c.fxTray != null) { $('#fxTrayB').innerHTML = trayBody(gs[c.fxTray]); $('#fxTray').dataset.lbl = gs[c.fxTray].lbl; return; }   // panel inferior fijo (sin pestañas)
    const ordn = (c.tray || gs.map((_, i) => i)).filter(i => gs[i]);
    const k = Math.max(0, Math.min(st.fxt || 0, ordn.length - 1)), g = gs[ordn[k]];
    $('#fxTabs').innerHTML = ordn.map((i, j) => `<button type="button" data-ftab="${j}" aria-pressed="${j === k}">${esc(gs[i].lbl)}</button>`).join('');
    const t = typeof g.titulo === 'function' ? g.titulo(D, s) : g.titulo, [tt, sub] = Array.isArray(t) ? t : [t];
    $('#fxTrayB').innerHTML = `<div class="head"><h2><span class="serTx">${esc(tt)}</span></h2></div>` + (sub ? `<p class="ref" style="margin:2px 0 6px;font-size:13px">${esc(sub)}</p>` : '')
      + graf(g.datos(d) || [], !!g.mm, 'ent', !!g.anual, typeof g.ov === 'function' ? g.ov(d) : g.ov);
    $('#fxTray').dataset.lbl = g.lbl;
  }
  const FOCO_CSS = `
  body .top.fx{display:grid!important;grid-template-columns:minmax(0,1fr)!important;grid-template-areas:"sel" "foco" "tray"!important;gap:12px!important;direction:ltr!important;align-items:start!important;height:auto!important;max-height:none!important;overflow:visible!important}
  body .top.fx>*{direction:ltr!important;margin:0!important;min-width:0!important;width:auto!important;max-width:none!important;height:auto!important;max-height:none!important;box-sizing:border-box}
  body .top.fx>.fx-sel{grid-area:sel!important}
  body .top.fx>.fx-foco{grid-area:foco!important}
  /* El hero (div.hero dentro de la tarjeta) usa la grilla de shell.css; el desglose geográfico va fuera de él, debajo.
     Escritorio: la tarjeta es angosta, así que cifra grande arriba y las 2 variaciones debajo en 2 columnas. Celular: lo deja como shell.css (cifra a la izquierda, variaciones a la derecha) */
  @media(min-width:601px){
    body .top.fx .fx-hero{grid-template-columns:minmax(0,1fr)!important;grid-template-areas:"ttl" "big" "vars" "src"!important;row-gap:8px!important}
    body .top.fx .fx-hero .vars{grid-template-columns:1fr 1fr!important}}
  body .top.fx>.fx-tray{grid-area:tray!important}
  /* Escritorio: foco y trayectoria a la izquierda (una debajo de otra); el selector de tema a la derecha */
  @media(min-width:601px){
    body .top.fx{grid-template-columns:minmax(0,2fr) minmax(0,1fr)!important;grid-template-areas:"foco sel" "tray sel"!important;gap:14px!important;align-items:stretch!important}
    /* En la vista del mes la tarjeta de trayectoria se oculta: sin fila vacía (su separación descuadraría el borde inferior) */
    body .top.fx.fx-sin-tray{grid-template-areas:"foco sel"!important;grid-template-rows:auto!important}}
  /* Celular (<= 600 px): una sola columna. 1) selector con tendencia, 2) foco del mes, 3) trayectoria */
  @media(max-width:600px){
    body .top.fx{grid-template-columns:minmax(0,1fr)!important;grid-template-areas:"sel" "foco" "tray"!important;gap:10px!important}}
  /* Botones principales (dim.fxTop): dentro de la tarjeta Tema, justo sobre su título; nunca se desbordan */
  .fx-sel .fx-tabs{margin:0 0 12px!important;flex-wrap:nowrap;width:100%;box-sizing:border-box}
  body .top.fx .fx-sel .fx-tabs button{flex:1 1 0!important;min-width:0!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;padding:6px 8px!important}
  @media(max-width:600px){
    body .top.fx.fx-m{overflow-x:hidden!important}
    body .top.fx .fx-sel .fx-tabs button{font-size:.95em}}
  /* Celular, Por tema: selector desplegable en lugar de la lista; los botones salen de la tarjeta y quedan debajo de ella */
  .fx-pick,.fx-tabsm{display:none!important}
  .fx-slide2,.fx-dots{display:none}
  @media(max-width:600px){
    body .top.fx.fx-m{grid-template-areas:"sel" "tabs" "foco"!important}
    body .top.fx.fx-m>.fx-tray{display:none!important}
    body .top.fx.fx-m .fx-sel .head{display:none!important}
    .fx-rail{display:flex;gap:12px;overflow-x:auto;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;scrollbar-width:none}
    .fx-rail::-webkit-scrollbar{display:none}
    .fx-rail>.fx-slide{flex:0 0 100%;min-width:0;scroll-snap-align:start;scroll-snap-stop:always}
    .fx-rail>.fx-slide2{display:block!important}
    .fx-dots{display:flex!important;justify-content:center;gap:8px;margin:8px 0 2px}
    .fx-dots button{width:8px;height:8px;padding:0;border:0;border-radius:99px;background:#c5ced6;transition:width .2s,background .2s}
    .fx-dots button[aria-current="true"]{width:22px;background:#13303f}
    body .top.fx.fx-m>.fx-tabsm{display:flex!important;grid-area:tabs;flex-wrap:nowrap;gap:6px;width:100%!important}
    body .top.fx.fx-m>.fx-tabsm button{flex:1 1 0!important;min-width:0!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;padding:8px 10px!important;font-size:.95em}
    body .top.fx.fx-m .fx-sel .fx-tabs,body .top.fx.fx-m .fx-sel .fx-opts,body .top.fx.fx-m .fx-sel .fx-cols,body .top.fx.fx-m .fx-sel .fx-note{display:none!important}
    body .top.fx.fx-m .fx-sel .fx-pick{display:flex!important;position:relative;align-items:center;justify-content:space-between;gap:10px;padding:11px 14px;border:1px solid #d3dbe1;border-radius:10px;background:#fff;color:#12303d;font-weight:700}
    .fx-pickT{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
    .fx-pick::after{content:"";flex:none;width:8px;height:8px;border-right:2px solid #12303d;border-bottom:2px solid #12303d;transform:rotate(45deg) translateY(-2px)}
    .fx-pick select{position:absolute;inset:0;width:100%;height:100%;opacity:0;cursor:pointer;font-size:16px}}
  .fx-sel .head{display:block;margin:0 0 10px;text-align:left}
  .fx-cols{display:flex;justify-content:space-between;align-items:baseline;gap:8px;margin:0;padding:0 12px;font-size:.8em;line-height:1.2}
  .fx-sel .head h2{margin:0 0 2px;font-size:1.05em;font-weight:700;line-height:1.2}
  .fx-opts{display:flex;flex-direction:column;gap:8px}
  .fx-opt{--gt-ok:#2E7D67;--gt-mal:#9E3B33;appearance:none;display:grid;grid-template-columns:auto minmax(0,1fr) auto;column-gap:10px;align-items:center;width:100%;margin:0;padding:10px 12px;text-align:left;font:inherit;color:inherit;background:#fff;border:1px solid #d3dbe1;border-radius:10px;cursor:pointer;transition:background .15s}
  .fx-opt:hover{background:#f6f9fb}
  .fx-opt:focus-visible{outline:2px solid #12303d;outline-offset:2px}
  .fx-opt[aria-pressed="true"]{background:rgba(18,48,61,.08);border-color:#12303d;box-shadow:inset 3px 0 0 #12303d}
  .fx-rk{font-weight:800;color:#6f8695;min-width:1ch}
  .fx-nm{min-width:0}
  .fx-nm b{display:block;font-size:1.02em;line-height:1.2}
  .fx-nm small{display:block;margin-top:2px;font-size:.8em;color:#6f8695}
  .fx-tr{text-align:right}
  .fx-tr b{display:block;font-weight:800;font-size:1.05em;line-height:1.15;white-space:nowrap;color:#12303d}
  .fx-tr b.ok{color:var(--gt-ok)} .fx-tr b.mal{color:var(--gt-mal)}
  .fx-tr small{display:block;margin-top:2px;font-size:.8em;color:#6f8695;white-space:nowrap}
  .fx-th{margin:0 0 8px!important;font-size:17px!important}
  /* Panel angosto (1/3 en escritorio): la tendencia va debajo del nombre, en una fila; en celular (tarjeta ancha) queda al lado */
  .fx-sel{container-type:inline-size}
  @container (max-width:280px){
    .fx-opt{grid-template-columns:auto minmax(0,1fr);grid-template-areas:"rk nm" "tr tr";row-gap:5px}
    .fx-rk{grid-area:rk} .fx-nm{grid-area:nm}
    .fx-tr{grid-area:tr;display:flex;justify-content:space-between;align-items:baseline;gap:8px;text-align:left;padding-top:5px;border-top:1px solid #e5e7eb}
    .fx-opt{padding:9px 10px}
    .fx-tr b,.fx-tr small{display:inline;margin:0}
    .fx-tr b{font-size:.95em}
    .fx-tr small{font-size:.75em}}
  /* Cápsula limpia (dim.selLimpio): una columna, sin número ni unidad; selección sutil con borde fino uniforme y fondo suave */
  .fx-opt.fx-lim{display:flex;flex-direction:column;align-items:stretch;gap:4px;padding:10px 12px}
  .fx-opt.fx-lim .fx-nm b{font-size:1.02em}
  .fx-opt.fx-lim .fx-tr{display:flex;flex-direction:row;justify-content:space-between;align-items:baseline;gap:8px;text-align:left;padding:0;border:0}
  .fx-opt.fx-lim .fx-tr b,.fx-opt.fx-lim .fx-tr small{display:inline;margin:0}
  .fx-opt.fx-lim .fx-tr b{font-size:.95em}
  .fx-opt.fx-lim .fx-tr small{font-size:.8em}
  .fx-opt.fx-lim[aria-pressed="true"]{background:rgba(18,48,61,.05);border-color:#9fb1bc;box-shadow:none}
  /* Foco limpio (dim.focoLimpio): cifra del mes a la izquierda y las dos comparativas enfrente; estilos propios */
  .fx-hero2{display:block}
  .fx-t2{margin:0 0 10px;font-size:1.05em;font-weight:700;line-height:1.25}
  .fx-top2{display:grid;grid-template-columns:auto minmax(0,1fr);column-gap:16px;align-items:center}
  .fx-top2:not(:has(.fx-orig)){grid-template-columns:minmax(0,1fr);justify-items:center;text-align:center}   /* sin Exterior: cifra grande (y su unidad) centrada */
  .fx-big2{font-weight:800;font-size:clamp(1.8rem,7vw,2.4rem);line-height:1;color:#12303d;white-space:nowrap}
  .fx-big2 span{display:block;margin:6px 0 0;font-size:.45em;line-height:1.1;font-weight:700;color:#6f8695}
  .fx-cmp{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start;min-width:0}
  .fx-c{display:flex;flex-direction:column;gap:1px;min-width:0}
  .fx-c span{font-size:.8em;line-height:1.25}
  .fx-c b{font-size:1.02em;line-height:1.2;white-space:nowrap}
  /* Origen (Colombia | Exterior) lado a lado; se apilan solas cuando no caben (celular) */
  .fx-orig{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;align-items:start;min-width:0}
  .fx-o{display:flex;flex-direction:column;align-items:center;text-align:center;gap:1px;min-width:0;padding:8px 10px;border:1px solid #e5e7eb;border-radius:10px}
  .fx-o span{font-size:.8em;line-height:1.25;font-weight:600}
  .fx-o b{font-size:1.1em;line-height:1.2;white-space:nowrap;color:#12303d}
  .fx-o small{font-size:.85em;line-height:1.2;color:#6f8695;white-space:nowrap}
  @media(max-width:600px){.fx-top2{column-gap:10px}.fx-orig{gap:8px}.fx-o{padding:6px 8px}.fx-o b{font-size:1em;white-space:normal}}
  @media(min-width:601px){
    body .top.fx{gap:8px!important}
    body .top.fx>.fx-foco,body .top.fx>.fx-tray{padding-top:10px!important;padding-bottom:10px!important}
    .fx-foco .fx-tabs{margin:0 0 6px}
    .fx-tray .head{margin-bottom:2px}
    .fx-th{margin:0 0 4px!important}
    .fx-foco .gf,.fx-tray .gf{margin-top:0}}
  /* Por tema: paneles más cerca de la barra de pestañas (sin hueco superior) y tarjeta inferior con aire abajo, sin recorte, antes del bloque publicitario */
  @media(min-width:601px){
    body[data-av-vista="comp"] #app{margin-top:0!important;padding-top:12px!important;padding-bottom:32px!important;box-sizing:border-box}
    body[data-av-vista="comp"] .top.fx{margin-top:0!important;padding-top:0!important;margin-bottom:28px!important}
    body[data-av-vista="comp"] .top.fx>.fx-foco,body[data-av-vista="comp"] .top.fx>.fx-sel{margin-top:0!important}
    body[data-av-vista="comp"] .top.fx>.fx-tray{padding-bottom:20px!important;overflow:visible!important}
    body[data-av-vista="comp"] .fx-tray svg{overflow:visible}}
  .fx-thead{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px;margin:0 0 10px}
  .fx-thead .fx-t2{margin:0;min-width:0}
  .fx-back{appearance:none;margin:0;padding:5px 12px;font:inherit;font-weight:600;font-size:.88em;color:#12303d;background:#fff;border:1px solid #d3dbe1;border-radius:999px;cursor:pointer;white-space:nowrap}
  .fx-back[hidden]{display:none}
  .fx-back:hover{background:#f6f9fb}
  .fx-back:focus-visible{outline:2px solid #12303d;outline-offset:2px}
  /* Vista de países: solo título + volver + lista; se ocultan cifras de octubre, comparativas, fuente y origen */
  .fx-o-btn{appearance:none;margin:0;font:inherit;color:inherit;text-align:center;background:#fff;cursor:pointer;transition:background .15s,border-color .15s}
  .fx-o-btn:hover{background:#f6f9fb}
  .fx-o-btn[aria-pressed="true"]{background:rgba(18,48,61,.06);border-color:#9fb1bc}
  .fx-o-btn:focus-visible{outline:2px solid #12303d;outline-offset:2px}
  .fx-orig .fx-o:only-child{grid-column:1 / -1}
  #fxPais{display:none}
  .fx-vext #fxPais{display:block}
  .fx-vext #fxDep{display:none}
  .fx-phead{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px;margin:0 0 6px}
  .fx-phead .fx-h{margin:0}
  #fxPais:not(:empty){margin-top:2px}
  .fx-vpais .fx-top2,.fx-vpais .fx-src2,.fx-vpais .fx-tog,.fx-vpais #fxDep{display:none!important}
  #fxDep:not(:empty){margin-top:2px}
  #fxDep .fx-note{margin:6px 2px 0}
  .fx-vpais .fx-pais{margin-top:0;padding-top:0;border-top:0}
  .fx-src2{display:block;margin-top:10px;font-size:.78em;line-height:1.3}
  .fx-tog{appearance:none;display:block;width:100%;margin:0;padding:8px 12px;font:inherit;font-weight:600;font-size:.92em;text-align:left;color:#12303d;background:#fff;border:1px solid #d3dbe1;border-radius:10px;cursor:pointer}
  .fx-tog:hover{background:#f6f9fb}
  .fx-tog:focus-visible{outline:2px solid #12303d;outline-offset:2px}
  .fx-tog::after{content:'▸';float:right;color:#6f8695}
  .fx-pais-body{margin-top:8px}
  .fx-pais-body[hidden]{display:none}
  .fx-note{margin:12px 2px 0;font-size:.82em;line-height:1.3}
  #fxGeo:not(:empty){margin-top:2px}
  .fx-geo{margin-top:10px;padding-top:10px;border-top:1px solid #e5e7eb}
  /* Mismo ancho en Departamentos y Países: se reserva siempre el espacio de la barra de desplazamiento (la lista de países es más corta y, sin esto, el panel y las filas se ensanchan al quitarse la barra);
     y las listas nunca empujan el ancho de la tarjeta */
  #app{scrollbar-gutter:stable}
  #fxDep,#fxPais,.fx-geo{min-width:0;max-width:100%}
  .fx-geo .glist{scrollbar-gutter:stable;overflow-x:hidden}
  .fx-geo .tr.g .nm{min-width:0}
  .fx-h{margin:0 0 6px;font-size:1em;font-weight:700;line-height:1.2}
  .fx-hrow{display:flex;justify-content:space-between;align-items:flex-end;gap:10px}
  .fx-hc{display:flex;flex-direction:column;align-items:flex-end;flex:none;font-size:.78em;line-height:1.25;color:#6f8695;text-align:right;white-space:nowrap}
  .fx-hc b{font-weight:600}
  .fx-geo .glist{max-height:340px;overflow-y:auto}
  .fx-geo .gwrap>.ref{display:none}
  .fx-geo .tr.g{padding:5px 6px;gap:2px 10px}
  .fx-geo .tr.g .vl strong{font-size:16px}
  .fx-geo .tr.g .nm{gap:3px}
  .fx-geo .tr.g .nm>small{font-size:11.5px}
  /* Pestañas de la trayectoria: sin recortar el texto (se parte en dos líneas si hace falta) */
  .fx-tabs{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 10px}
  body .top.fx .fx-tabs button{flex:1 1 auto!important;min-width:0!important;white-space:normal!important;overflow:visible!important;text-overflow:clip!important;line-height:1.2!important;padding:5px 10px!important;text-align:center}`;
  if (Object.values(dims).some(d => d.foco) && !document.getElementById('avFocoCss')) { const sf = document.createElement('style'); sf.id = 'avFocoCss'; sf.textContent = FOCO_CSS; document.head.appendChild(sf); }

  // ---- Vista departamental en bloques (dim.tres, opcional) ----
  // dim.tres = {resumen: (x, D) => {kick, ttl, big, unit, cel: [{l, v, u}], src}, graficas: (x, D) => [{lbl, titulo, sub, datos, ov}]}
  // Arriba: resumen del elemento (nombre, cifra grande y cantidades por tema) y, dentro del mismo panel, su lista dim.hijos (p. ej. municipios) con scroll interno.
  // Debajo: una gráfica de barras independiente por cada elemento de graficas() (cada una con su título, su unidad y su propia escala). Selector a la derecha (escritorio).
  // En celular sigue siendo un carrusel de fichas: resumen + lista, y una ficha por gráfica
  const esTres = () => !!(dims[st.vista] && dims[st.vista].tres);
  const TRES_CSS = `
  .dp-wrap{container-type:inline-size;min-width:0}
  .dp-kick{margin:0 0 2px;font-size:.8em;line-height:1.2;color:#6f8695}
  .dp-t{margin:0 0 10px;font-size:1.2em;font-weight:700;line-height:1.2;overflow-wrap:anywhere}
  /* Cifra grande a la izquierda y los 3 temas a su derecha, uno al lado del otro; si el panel es angosto (< 400 px), la cifra va arriba y los 3 temas debajo */
  .dp-row{display:grid;grid-template-columns:minmax(0,1fr);gap:12px 14px;align-items:center}
  @container (min-width:400px){.dp-row{grid-template-columns:minmax(0,max-content) minmax(0,1fr)}.dp-big{max-width:7.5em}}
  .dp-row.dp-nb{grid-template-columns:minmax(0,1fr)!important}   /* r.big null: sin cifra grande, los temas ocupan todo el ancho */
  .dp-big b{display:block;font-weight:800;font-size:clamp(1.9rem,7vw,2.6rem);line-height:1;color:#12303d;white-space:nowrap}
  .dp-big span{display:block;margin-top:5px;font-size:.85em;line-height:1.15;font-weight:600;color:#6f8695}
  /* Cada tema: nombre, cifra, unidad y, debajo, el % que representa del total de ese tema (x.p, opcional) */
  .dp-cel{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:6px;min-width:0}
  .dp-c{display:flex;flex-direction:column;align-items:center;text-align:center;gap:2px;min-width:0;padding:8px 5px;border:1px solid #e5e7eb;border-radius:10px}
  .dp-l{display:flex;align-items:center;justify-content:center;min-height:2.3em;font-size:.75em;line-height:1.15;font-weight:600;color:#12303d;white-space:normal;overflow-wrap:anywhere}
  .dp-c b{font-size:1.1em;line-height:1.15;color:#12303d;white-space:nowrap}
  .dp-c small{font-size:.75em;line-height:1.2;color:#6f8695;white-space:nowrap}
  .dp-p{align-self:stretch;margin-top:3px;padding-top:4px;border-top:1px solid #e5e7eb;font-size:.82em;line-height:1.2;font-weight:700;color:#12303d;white-space:nowrap}
  .dp-mun{margin-top:14px;padding-top:12px;border-top:1px solid #e5e7eb;min-width:0;max-width:100%}
  .dp-mh{margin:0 0 6px;font-size:1em;font-weight:700;line-height:1.2}
  .dp-mun .gwrap{min-width:0;max-width:100%}
  .dp-mun .gwrap>.ref{display:none}
  .dp-mun .glist{height:auto!important;max-height:300px!important;overflow-y:auto!important;overflow-x:hidden!important;scrollbar-gutter:stable}
  .dp-mun .tr.g{padding:5px 6px;gap:2px 10px}
  .dp-mun .tr.g .vl strong{font-size:16px}
  .dp-mun .tr.g .nm{gap:3px;min-width:0}
  .dp-mun .tr.g .nm>small{font-size:11.5px}
  .dp-chips{display:flex;flex-wrap:wrap;gap:1px 10px;white-space:nowrap;font-size:12px;line-height:1.35;color:#6f8695}
  .dp-chips b{color:#1b2f3d;font-weight:700}
  .dp-chips i{font-style:normal;color:#6f8695}
  .dp-src{display:block;margin-top:10px;font-size:.78em;line-height:1.3}
  .dp-g svg{overflow:visible;width:100%;height:auto;display:block}
  .dp-3{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0}   /* gráficas: una debajo de otra */
  .dp-mini{min-width:0}
  .dp-mt{display:flex;align-items:baseline;gap:6px;margin:0 0 2px;font-size:.95em;font-weight:700;line-height:1.2;white-space:nowrap;min-width:0}
  .dp-mn{overflow:hidden;text-overflow:ellipsis;min-width:0}
  .dp-mu{flex:none;font-size:.85em;font-weight:500;color:#6f8695}
  .dp-ms{margin:2px 0 4px;font-size:.8em;line-height:1.2;color:#6f8695}
  .dp-mini .gf{margin:0}
  .dp-ley{margin:4px 0 0;font-size:.82em;line-height:1.3}
  .top.dp .cl .clfoot,.top.dp .cl .head small:empty{display:none!important}
  /* Celular: los botones salen de la tarjeta del selector y quedan debajo de ella; las 3 gráficas pasan a carrusel (deslizar) con puntos */
  .dp-tabsm{display:none!important}
  .dp-dots{display:none}
  @media(max-width:600px){
    body .top.dp .cl .fx-tabs{display:none!important}
    body .top.dp>.dp-tabsm{display:flex!important;flex-wrap:nowrap;gap:6px;width:100%;box-sizing:border-box;margin:0;padding:0}
    body .top.dp>.dp-tabsm button{flex:1 1 0!important;min-width:0!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;padding:8px 10px!important}
    body .top.dp .dp-3{display:flex!important;grid-template-columns:none!important;gap:12px;overflow-x:auto!important;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;overscroll-behavior-x:contain;scrollbar-width:none}
    body .top.dp .dp-3::-webkit-scrollbar{display:none}
    body .top.dp .dp-3>.dp-mini{flex:0 0 100%!important;min-width:0;scroll-snap-align:start;scroll-snap-stop:always}
    .dp-dots{display:flex;justify-content:center;gap:8px;margin:8px 0 4px}
    .dp-dots button{width:8px;height:8px;padding:0;border:0;border-radius:99px;background:#c5ced6;transition:width .2s,background .2s}
    .dp-dots button[aria-current="true"]{width:22px;background:#13303f}}
  /* dim.tres.tabs: botones sobre el selector (como Por tema); la vista inactiva se oculta y la activa ocupa el espacio de las dos tarjetas */
  body .top.dp .car>.card.dp-off{display:none!important}
  .top.dp>.cnav{display:none!important}
  .top.dp .cl .fx-tabs{display:flex;flex-wrap:nowrap;gap:6px;margin:0 0 12px;width:100%;box-sizing:border-box}
  body .top.dp .cl .fx-tabs button{flex:1 1 0!important;min-width:0!important;white-space:nowrap!important;overflow:hidden!important;text-overflow:ellipsis!important;padding:6px 8px!important}
  @media(max-width:600px){.dp-mun .glist{max-height:230px!important}.dp-3{grid-template-columns:1fr;gap:8px}.dp-mt{min-height:0}}
  @media(min-width:601px){
    /* Misma disposición que Por tema: bloques a la izquierda (2/3), selector a la derecha (1/3); sin alturas fijas, para que nada quede recortado */
    body .top.dp{display:grid!important;grid-template-columns:minmax(0,2fr) minmax(0,1fr)!important;grid-template-areas:"main sel"!important;gap:14px!important;direction:ltr!important;align-items:stretch!important;height:auto!important;max-height:none!important;overflow:visible!important}
    body .top.dp>.cnav{display:none!important}
    body .top.dp>.cl{grid-area:sel!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;max-height:none!important;margin:0!important;box-sizing:border-box}
    /* El selector se estira a la altura de la columna izquierda; su lista ocupa el resto y desplaza por dentro */
    body .top.dp>.cl{display:flex!important;flex-direction:column!important}
    body .top.dp .cl #lista{flex:1 1 0!important;height:auto!important;min-height:280px!important;max-height:none!important;overflow-y:auto!important;overflow-x:hidden!important}
    body .top.dp>.carw{grid-area:main!important;display:block!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;max-height:none!important;overflow:visible!important;margin:0!important}
    body .top.dp .car{display:flex!important;flex-direction:column!important;gap:12px!important;width:100%!important;min-width:0!important;height:auto!important;max-height:none!important;overflow:visible!important;scroll-snap-type:none!important}
    body .top.dp .car>.card{display:block!important;order:0!important;flex:0 0 auto!important;width:auto!important;min-width:0!important;max-width:none!important;height:auto!important;max-height:none!important;margin:0!important;box-sizing:border-box;overflow:visible!important}
    body .top.dp .car>.card.dp-g{padding-bottom:18px!important}
    /* Margen superior equilibrado (ya lo fija sel-der) y aire inferior para que los paneles cierren limpios sobre el footer */
    body[data-av-vista="dep"] #app{padding-bottom:32px!important;box-sizing:border-box}
    body[data-av-vista="dep"] .top.dp{margin-bottom:28px!important}}`;
  if (Object.values(dims).some(d => d.tres) && !document.getElementById('avTresCss')) { const s5 = document.createElement('style'); s5.id = 'avTresCss'; s5.textContent = TRES_CSS; document.head.appendChild(s5); }
  function tresRender() {
    const v = st.vista, c = dims[v];
    $('#app').innerHTML = `
      <div class="top dp sel-der" id="top">
        <section class="card cl" aria-label="${esc(tit0(c))}">
          ${c.tres.tabs ? '<div class="tabs htabs gtabs fx-tabs" id="dpTabs" role="group" aria-label="Vista del panel"></div>' : ''}
          <div class="head"><h2>${esc(tit0(c))}</h2><small class="mute">${med(c)}</small></div>
          <div class="clfoot"><small class="mute clm">${med(c)}</small><p class="ref">${c.ref(D)}</p></div>
          <div class="selW"><span class="selT" id="selT"></span><select class="selL" id="selLista" aria-label="Elegir"></select></div>
          <div class="list" id="lista"></div>
        </section>
        ${c.tres.tabs ? '<div class="tabs htabs gtabs fx-tabs dp-tabsm" id="dpTabsM" role="group" aria-label="Vista del panel"></div>' : ''}
        <div class="cnav" id="cnav"></div>
        <div class="carw"><div class="car">
          <section class="card dp-res" id="dpRes" data-lbl="${esc(c.una)}" aria-label="${esc(c.una)}"></section>
          <section class="card cg dp-g" id="dpGs" data-lbl="${esc(c.tres.lbl || PM.card)}" aria-label="${esc(c.tres.lbl || PM.card)}"></section>
        </div></div>
      </div>`;
    lista();
  }
  // Dibuja las minigráficas al ancho real de su columna (1 unidad del dibujo = 1 px): la letra se ve nítida y la tarjeta queda baja
  // Altura de las gráficas: parte de g.ov.alto y se reduce (mínimo TRES_MIN) hasta que la tarjeta de trayectoria no sea más alta que la de “mes” (Octubre)
  const TRES_MIN = 96;
  function tresAltoMes() {   // altura de la tarjeta del mes aunque esté oculta (se muestra un instante, sin pintar, y se restaura)
    const r = $('#dpRes'); if (!r) return 0;
    const off = r.classList.contains('dp-off'); if (off) r.classList.remove('dp-off');
    const h = r.offsetHeight; if (off) r.classList.add('dp-off'); return h;
  }
  function tresCharts() {
    if (!esTres()) return;
    const s = cur(), c = dims[s.tipo], gs = c.tres.graficas(s.d, D), cols = document.querySelectorAll('#dpGs .dp-gc'); if (!cols.length) return;
    const w = Math.floor(cols[0].clientWidth) || 260, dp = $('#dpGs');
    const dibujar = alto => cols.forEach((el, i) => { const g = gs[i]; if (g) el.innerHTML = graf(g.datos || [], false, 'ent', true, {...g.ov, ancho: w, alto}).replace(/<p class="ref"[^>]*>[\s\S]*?<\/p>/g, ''); });
    let alto = MOV.matches ? 170 : ((gs[0] && gs[0].ov && gs[0].ov.alto) || 128);
    dibujar(alto);
    const meta = tresAltoMes();
    for (let k = 0; k < 3 && meta && dp && dp.offsetHeight > meta && alto > TRES_MIN; k++) {
      alto = Math.max(TRES_MIN, alto - Math.ceil((dp.offsetHeight - meta) / gs.length) - 1); dibujar(alto);
    }
    if (dp) { dp.dataset.w = w; dp.dataset.alto = alto; }
  }
  // dim.tres.tabs (opcional) = {tray: 'Trayectoria', mes: D => etiqueta del mes}: botones sobre el selector. 'mes' (por defecto) = resumen + municipios; 'tray' = las gráficas, una debajo de otra.
  // Sin tabs se ven las dos tarjetas, como antes. Las gráficas se dibujan al mostrarse, porque su ancho se mide en pantalla
  function tresTabs() {
    const s = cur(), c = dims[s.tipo], tb = c.tres.tabs, tw = $('#dpTabs'), tw2 = $('#dpTabsM');
    if (tb && tw) {
      const k = st.dtab === 'tray' ? 'tray' : 'mes', lm = typeof tb.mes === 'function' ? tb.mes(D) : tb.mes || 'Mes';
      const bt = [['tray', tb.tray || 'Trayectoria'], ['mes', lm]].map(([v, l]) => `<button type="button" data-dtab="${v}" aria-pressed="${v === k}">${esc(l)}</button>`).join('');
      tw.innerHTML = bt; if (tw2) tw2.innerHTML = bt;
      $('#dpRes').classList.toggle('dp-off', k !== 'mes'); $('#dpGs').classList.toggle('dp-off', k !== 'tray');
    }
    if (!tb || st.dtab === 'tray') tresCharts();
    tresDots(); carNav(true);
  }
  let tresRz = 0;
  window.addEventListener('resize', () => { clearTimeout(tresRz); tresRz = setTimeout(() => { const dp = $('#dpGs'), c0 = dp && dp.querySelector('.dp-gc'); if (D && esTres() && c0 && c0.clientWidth && Math.floor(c0.clientWidth) !== +dp.dataset.w) tresCharts(); }, 150); });
  function tresPaint() {
    const s = cur(), c = dims[s.tipo], d = s.d, r = c.tres.resumen(d, D), gs = c.tres.graficas(d, D), hs = c.hijos ? c.hijos.get(d) : [];
    const res = $('#dpRes'); if (!res) return;
    res.innerHTML = `<div class="dp-wrap">${r.kick ? `<div class="dp-kick">${esc(r.kick)}</div>` : ''}<h2 class="dp-t">${esc(r.ttl)}</h2>
      <div class="dp-row${r.big == null ? ' dp-nb' : ''}">
        ${r.big == null ? '' : `<div class="dp-big"><b>${r.big}</b><span>${r.unit}</span></div>`}
        <div class="dp-cel">${r.cel.map(x => `<div class="dp-c"><span class="dp-l">${esc(x.l)}</span><b>${x.v}</b><small>${esc(x.u)}</small>${x.p ? `<span class="dp-p">${esc(x.p)}</span>` : ''}</div>`).join('')}</div>
      </div></div>
      ${c.hijos ? `<div class="dp-mun" id="dpMun"><div class="dp-mh">${esc(hlab(c.hijos, d))}${hs.length ? ` (${hs.total || hs.length})` : ''}</div>${hijosHtml(d, c)}</div>` : ''}
      ${r.src ? `<small class="mute dp-src">${esc(r.src)}</small>` : ''}`;
    // Una sola tarjeta: título del bloque, las minigráficas en columnas iguales (una columna en celular) y una leyenda compartida al pie
    const gt = $('#dpGs'); if (gt) gt.innerHTML = `<div class="head"><h2><span class="serTx">${esc(c.tres.titulo ? c.tres.titulo(d, D) : '').replace(/\n/g, '<br>')}</span></h2></div>
      <div class="dp-3">${gs.map(g => `<div class="dp-mini"><h3 class="dp-mt"><span class="dp-mn">${esc(g.titulo)}</span>${g.sub ? `<span class="dp-mu">· ${esc(g.sub)}</span>` : ''}</h3><div class="dp-gc"></div></div>`).join('')}</div>
      <div class="dp-dots" role="group" aria-label="Gráficas">${gs.map((g, i) => `<button type="button" data-dpd="${i}" aria-label="${esc(g.titulo)}" aria-current="${i === 0}"></button>`).join('')}</div>
      ${c.tres.ley ? `<p class="ref dp-ley">${c.tres.ley}</p>` : ''}`;
    const rail = gt && gt.querySelector('.dp-3'); if (rail) rail.addEventListener('scroll', tresDots, {passive: true});
    tresTabs();
  }
  // Puntos del carrusel de gráficas (celular): marca la gráfica visible
  function tresDots() {
    const r = $('#dpGs .dp-3'), ds = document.querySelectorAll('#dpGs .dp-dots button'); if (!r || !ds.length) return;
    const k = r.children.length > 1 ? r.children[1].offsetLeft - r.children[0].offsetLeft : r.clientWidth, i = Math.max(0, Math.min(ds.length - 1, Math.round(r.scrollLeft / (k || 1))));
    ds.forEach((b, j) => b.setAttribute('aria-current', j === i));
  }

  function hero() {
    if (esTres()) return tresPaint();
    if (esFoco()) return focoPaint();
    if (esCombo()) return comboPaint();
    const s = cur(), per = D.periodo, c = dims[s.tipo], enE = !!c, h = enE ? c.hero(s.d, D) : cfg.nac(D);
    const src = h.src || `${per.etiqueta} · Fuente: ${D.fuente}`;
    let prev = '';
    if (!enE && cfg.prevTitle) {
      const ant = (s.datos || []).slice(-5, -1).reverse().filter(p => p.valor != null);
      if (ant.length) prev = `<div class="prev"><span class="th">${cfg.prevTitle}</span>${ant.map(p => `<div class="pr"><span>${esc(p.mes)}${p.anio !== per.anio ? ' ' + p.anio : ''}</span><b>${fmt(p.valor, dcv([p], 'nac'))}${ucv('nac')}</b><small class="${vcl(p[G.vf])}">${p[G.vf] == null ? '—' : flecha(p[G.vf]) + ' ' + sg(p[G.vf], G.vd) + G.vs}</small></div>`).join('')}</div>`;
    }
    // c.prev (opcional) = {titulo, n}: lista de los n meses previos (por defecto 4) de la serie de 12 meses del elemento, solo con su valor. Solo para elementos (paneles de tema o departamento). Las filas llevan solo el número: la unidad va en el título (titulo puede ser (D, d) => texto).
    if (enE && c.prev) {
      const n = c.prev.n || 4, ant = (s.datos || []).slice(-(n + 1), -1).reverse().filter(p => p.valor != null),
        tt = typeof c.prev.titulo === 'function' ? c.prev.titulo(D, s.d) : c.prev.titulo;
      if (ant.length) prev = `<div class="prev"><span class="th">${esc(tt)}</span>${ant.map(p => `<div class="pr"><span>${esc(p.mes)}${p.anio !== per.anio ? ' ' + p.anio : ''}</span><b>${fmt(p.valor, dcv(ant, 'ent'))}</b></div>`).join('')}</div>`;
    }
    const hj = enE && c.hijos, trayDesk = !!(hj && c.trayMes && !MOV.matches), hj2 = enE && !!c.hijos2 && c.hijos2.get(s.d).length > 0;   // hijos2 (opcional): segunda lista, p. ej. municipios; sin elementos no hay pestaña ni ficha
    if (MOV.matches && st.htab !== 'ent') st.htab = 'ent';   // en celular los hijos son fichas del carrusel
    if (st.htab === 'mun' && !hj2) st.htab = 'ent';
    if (trayDesk) st.htab = 'ent';
    const gr = !!hj && (st.htab === 'hijos' || st.htab === 'mun'), nH = hj ? c.hijos.get(s.d).length : 0, n2 = hj2 ? c.hijos2.get(s.d).length : 0;
    const lb = hj ? hlab(c.hijos, s.d) : '', lb2 = enE && c.hijos2 ? hlab(c.hijos2, s.d) : '';
    $('#hero').className = 'card hero' + (hj && !trayDesk ? ' wt' + (gr ? ' gr' : '') : '');
    const tabsH = hj && !trayDesk ? `<div class="tabs htabs" role="group" aria-label="Contenido del panel">
      <button data-htab="ent" aria-pressed="${!gr}">${c.una}</button>
      <button data-htab="hijos" aria-pressed="${st.htab === 'hijos'}">${lb}${nH ? ` (${nH})` : ''}</button>${hj2 ? `
      <button data-htab="mun" aria-pressed="${st.htab === 'mun'}">${lb2} (${n2})</button>` : ''}</div>` : '';
    const cuerpo = st.htab === 'mun' && hj2 ? hijosHtml(s.d, c, c.hijos2) : gr ? hijosHtml(s.d, c) : `<div class="big${h.bigCls ? ' ' + h.bigCls : ''}">${h.big}${h.unit ? `<span>${h.unit}</span>` : ''}</div>
      <div class="vars">${h.filas}</div>${prev}
      <small class="mute src">${h.com ? esc(h.com) + '<br>' : ''}${h.extra ? h.extra + '<br>' : ''}${esc(src)}${cfg.nota ? '<br>' + cfg.nota : ''}</small>`;
    // cfg.estandar (opcional): en Nacional, botones sobre el título: Trayectoria (fila 1) y Top de cada dimensión (fila 2). Siempre hay uno activo; el resto de fichas se oculta
    const modos = !enE && st.vista === 'gen' && cfg.estandar ? [{k: 'graf', lbl: 'Trayectoria'}, ...(cfg.nacNav ? nacDims() : K.filter(hayTop)).map(k => ({k, lbl: 'Top ' + (cfg.nacNav ? nacDef(k).plural : dims[k].topLbl || dims[k].plural)}))] : null;
    if (modos && !modos.some(m => m.k === st.gm)) st.gm = 'graf';
    const btnGm = m => `<button data-gm="${m.k}" aria-pressed="${st.gm === m.k}">${esc(m.lbl)}</button>`;
    const tabsGm = modos && cfg.nacSolo && modos.length < 2 ? '' : modos && cfg.nacNav ? nacNavHtml() : modos ? `<div class="gmtabs" role="group" aria-label="Contenido de Nacional"><div class="tabs">${btnGm(modos[0])}</div>${modos.length > 1 ? `<div class="tabs">${modos.slice(1).map(btnGm).join('')}</div>` : ''}</div>` : '';
    $('#hero').innerHTML = `${enE ? `<div class="kick kv"><span class="kk">${esc(c.kick)}</span><span class="kc">${esc(h.ttl)}</span></div>` : ''}${tabsH}${tabsGm}
      <div class="ttl">${esc(h.ttl)}</div>${cuerpo}`;
    if (modos && cfg.nacNav && $('#nbar')) $('#nbar').innerHTML = nacBarraBtns();   // escritorio: Historial + conmutador de dimensión como barra sobre el panel izquierdo (en celular siguen en el hero)
    if (modos && $('#top')) { $('#top').dataset.gm = st.gm; if (cfg.nacNav) $('#top').dataset.nn = '1'; }   // el CSS (escritorio) acomoda el Top activo en el lugar de las gráficas
    if (modos) document.querySelectorAll('.car > .cs1, .car > .cs2, .car > .ctop').forEach(x => {
      const ver = x.classList.contains('ctop') ? x.dataset.k === st.gm : st.gm === 'graf';
      if (ver) x.style.removeProperty('display'); else x.style.setProperty('display', 'none', 'important');
    });
    $('#hero').dataset.lbl = enE ? c.una : 'Total';
    const hh = $('#heroHijos');
    if (hh && hj) { hh.dataset.lbl = lb; hh.innerHTML = `<div class="ttl">${lb}${nH ? ` (${nH})` : ''}</div>${hijosHtml(s.d, c)}`; }
    const hv = $('#heroVen');
    if (hv && enE && c.ventana) { hv.dataset.lbl = nacTxt(c.ventana.lbl); hv.innerHTML = `<h3 class="cgt">${esc(c.ventana.plural)} · ${esc(c.nom(s.d))}</h3>${cruceHtml(s.tipo, c.ventana)}`; }
    const hc = $('#heroCruce');
    if (hc && enE && c.cruce) { hc.dataset.lbl = c.cruce.plural; hc.innerHTML = `<h3 class="cgt">${esc(c.cruce.plural)} · ${esc(c.nom(s.d))}</h3>${cruceHtml(s.tipo)}`; }
    const hm = $('#heroMun');
    if (hm) { hm.classList.toggle('nada', !hj2); hm.dataset.lbl = lb2; hm.innerHTML = hj2 ? `<div class="ttl">${lb2} (${n2})</div>${hijosHtml(s.d, c, c.hijos2)}` : ''; }
    carNav(true);
  }

  // Lista de hijos de la entidad elegida; h.det (opcional) es una línea de detalle bajo la barra
  function hijosHtml(d, c, hj = c.hijos) {
    const hs = hj.get(d), lb = hlab(hj, d);
    if (!hs.length) return `<div class="gwrap"><p class="vacio">Sin detalle de ${lb.toLowerCase()}.</p></div>`;
    return `<div class="gwrap"><div class="glist" tabindex="0" aria-label="${esc(lb)}">${hs.map((h, i) => `
      <div class="tr g">
        <span class="rk">${hj.rank === false || h.sinRk ? '•' : i + 1}</span>
        ${h.chips ? `<span class="nm"><span class="wrap">${esc(h.nombre)}</span><span class="dp-chips">${h.chips.map(k => `<span>${esc(k.l)} <b>${esc(k.v)}</b>${k.p ? ` <i>${esc(k.p)}</i>` : ''}</span>`).join('')}</span></span>` : `<span class="nm"><span class="wrap">${esc(h.nombre)}</span><span class="bar"><b class="${cls(h.bar !== undefined ? h.bar : h.delta)}" style="width:${h.w}%"></b></span>${h.det ? `<small class="mute">${esc(h.det)}</small>` : ''}</span>
        <span class="vl"><strong${cl(cls(h.val))}>${h.valTxt}</strong><small class="${cls(h.delta)}">${h.sub || ''}</small></span>`}</div>`).join('')}</div>
      <p class="ref">${typeof hj.nota === 'function' ? hj.nota(d, D) : hj.nota}</p></div>`;
  }

  function marcar() {
    const v = st.vista, its = items(v), sel = st.sel[v].d, sl = $('#selLista');
    document.querySelectorAll('#lista [data-e]').forEach(x => x.setAttribute('aria-pressed', its[x.dataset.e] === sel));
    if (sl) sl.value = its.indexOf(sel); selTitle();
  }

  // c.vsub (opcional): texto de la segunda línea de cada fila de la lista (en lugar de la variación); p. ej. "% del índice total"
  function lista() {
    const v = st.vista, c = dims[v], todas = items(v), its = ord(v), sel = st.sel[v].d;
    const ts = its.map(x => c.val(x) || 0), mx = Math.max(...ts), mn = Math.min(...ts), l = $('#lista'), G = Gt(v);
    // c.fila (opcional): (x, D) => {valTxt, det, sub, delta}. Pinta la lista con el estilo "Top": ranking, nombre, barra, detalle bajo la barra y valor a la derecha (sin fondo de color)
    if (medOn(v)) medPinta(v);   // cfg.medidas + dims[v].medidas: tabla compacta con el valor de la medida elegida en el menú
    else if (c.fila) { const mxv = Math.max(...its.map(x => c.val(x) || 0), .01);
      l.innerHTML = its.map((x, i) => { const r = c.fila(x, D);
        // r.solo (opcional): fila limpia, solo el secuencial y el nombre (sin barra ni cifras)
        if (r.solo) return `<button type="button" class="tr g lrow solo" data-e="${todas.indexOf(x)}" data-v="${v}" title="${esc(c.nom(x))}" aria-pressed="${sel === x}">
          <span class="rk">${i + 1}</span><span class="nm"><span class="wrap">${esc(c.nom(x))}</span></span>${r.valTxt ? `<span class="vl"><strong>${r.valTxt}</strong></span>` : ''}</button>`;
        return `<button type="button" class="tr g lrow" data-e="${todas.indexOf(x)}" data-v="${v}" title="${esc(c.nom(x))}" aria-pressed="${sel === x}">
          <span class="rk">${i + 1}</span>
          <span class="nm"><span class="wrap">${esc(c.nom(x))}</span><span class="bar"><b class="${cls(r.delta)}" style="width:${100 * (c.val(x) || 0) / mxv}%"></b></span>${r.det ? `<small class="mute">${esc(r.det)}</small>` : ''}</span>
          <span class="vl"><strong>${r.valTxt}</strong><small class="${cls(r.delta)}">${r.sub || ''}</small></span></button>`; }).join('');
    } else
    l.innerHTML = its.map((x, i) => {
      // c.alfa (opcional): intensidad 0..1 absoluta; c.rowCls (opcional): clase extra de la fila (p. ej. para pintarla distinto según la dirección)
      const a = c.alfa ? .08 + .52 * Math.min(1, Math.max(0, c.alfa(x) || 0)) : .08 + .52 * ((c.val(x) || 0) - mn) / ((mx - mn) || 1), vr = c.vr(x), rc = c.rowCls ? c.rowCls(x) : '';
      return `<button class="row${rc ? ' ' + rc : ''}" style="--a:${a.toFixed(2)}" data-e="${todas.indexOf(x)}" data-v="${v}" title="${esc(c.nom(x))}" aria-pressed="${sel === x}">
        <span class="rk">${i + 1}</span>
        <span class="nm"><span>${esc(c.nom(x))}</span>${subx(c, x)}</span>
        <span class="vl"><strong>${c.valTxt(x)}</strong><small class="${c.vsub ? '' : vcl(vr, G)}">${c.vsub ? c.vsub(x) : vr == null ? (typeof G.nulo === 'function' ? G.nulo(x) : G.nulo || '') : sg(vr, G.vd) + G.vs}</small></span></button>`;
    }).join('');
    const r = l.querySelector('[aria-pressed=true]');
    if (r && medOn(v)) l.scrollTop = Math.max(0, l.scrollTop + r.getBoundingClientRect().top - l.getBoundingClientRect().top - (l.clientHeight - r.offsetHeight) / 2);
    else if (r) l.scrollTop = Math.max(0, r.offsetTop - l.offsetTop - (l.clientHeight - r.offsetHeight) / 2);
    const sl = $('#selLista');
    sl.setAttribute('aria-label', 'Elegir ' + c.una.toLowerCase());
    sl.innerHTML = its.map(x => `<option value="${todas.indexOf(x)}"${sel === x ? ' selected' : ''}>${esc(c.opt ? c.opt(x, D) : `${c.valTxt(x)} · ${c.nom(x)}`)}</option>`).join(''); selTitle();
  }

  // cfg.nacNav (opcional; requiere cfg.estandar): en Nacional, el panel derecho trae una lista de componentes y el lado izquierdo carga según ellos:
  //   [Historial] (gráficas de 12 meses y mismo mes) · [Divisiones | Ciudades] (conmutador) · lista de medidas siempre visible (tablas compactas de 3 columnas)
  // cfg.nacNav.dims (opcional) = claves que muestra el conmutador (por defecto, las dims con top); cfg.nacNav.def[k] (opcional) define una dimensión que no es una vista:
  //   {k: clave en D.dimensiones, una, plural, nom: x => texto, sub: x => línea pequeña bajo el nombre, ord: (a, b) => n, abre: (x, D) => ({v: dimensión, e: índice}) = qué ficha abre la fila}
  // cfg.nacNav = {historial: texto, nota: texto, metricas: [{k, lbl: texto | D => texto, h3: texto | (D, amplitud) => texto,
  //     ord: (a, b, dim) => n  (o val: x => número, de mayor a menor, nulos al final; desempata dim.ord),
  //     dims: ['sub'] (opcional; la medida solo aparece en esas dimensiones),
  //     puesto: (x) => n (opcional; por defecto 1..n en el orden de la medida),
  //     cel: (x, D) => html de la 3.ª columna, nac: D => html de la fila fija "Total nacional" (opcional),
  //     pie: (D, {a, plural, its, k}) => texto bajo la tabla (opcional)}]}
  // El nombre de cada fila es un botón con data-e / data-v y la fila entera abre el detalle (listener de tr[data-rowbtn]); sin scroll horizontal.
  const nacDef = k => (cfg.nacNav.def || {})[k] || dims[k];
  const nacItems = k => ((D.dimensiones || {})[nacDef(k).k] || {}).items || [];
  const nacDims = () => (cfg.nacNav.dims || K.filter(hayTop)).filter(k => nacDef(k) && nacItems(k).length);
  const nacDim = () => { const ds = nacDims(); return ds.includes(st.nd) ? st.nd : ds[0]; };
  // metricas[].dims (opcional) = claves de dimensión donde aplica la medida (p. ej. ['sub'] para «Contribución»); sin dims aplica a todas. Si la medida elegida no aplica a la dimensión, se usa la primera que sí
  const nacMets = (k = nacDim()) => cfg.nacNav.metricas.filter(m => !m.dims || m.dims.includes(k));
  const nacMet = (k = nacDim()) => { const ms = nacMets(k); return ms.find(m => m.k === st.nm) || ms[0]; };
  const nacTxt = (x, ...a) => typeof x === 'function' ? x(D, ...a) : x;
  function nacBarraBtns() {
    const N = cfg.nacNav, hist = st.gm === 'graf', dk = nacDim();
    return `<button type="button" data-gm="graf" aria-pressed="${hist}">${esc(N.historial)}</button>`
      + nacDims().map(k => `<button type="button" data-nd="${k}" aria-pressed="${!hist && dk === k}">${esc(nacDef(k).plural)}</button>`).join('');
  }
  function nacNavHtml() {
    const N = cfg.nacNav, hist = st.gm === 'graf', dk = nacDim(), M = nacMet();
    return `<div class="gmtabs nnav" role="group" aria-label="Contenido de Nacional" data-hist="${hist}">
      <div class="tabs"><button type="button" data-gm="graf" aria-pressed="${hist}">${esc(N.historial)}</button></div>
      <div class="tabs nsw" role="group" aria-label="Dimensión">${nacDims().map(k => `<button type="button" data-nd="${k}" aria-pressed="${!hist && dk === k}">${esc(nacDef(k).plural)}</button>`).join('')}</div></div>`;
  }
  // Tabla compacta de 3 columnas (# · nombre · valor), sin scroll horizontal. o = {una, h3, aria, filas: [{puesto, nom, sub, ab: {v, e} | null, cel}], ref: {nom, cel} | null, pie, nota}
  // ab = ficha que abre la fila (v: dimensión, e: posición en items(v)); sin ab la fila no es clicable. ref = fila fija de referencia (p. ej. el total nacional).
  // o.buscar (opcional, solo Nacional con dims[k].buscar) = {ph, aria, plural, todas, opts: [[valor, texto]]}: buscador de texto + filtro (p. ej. por división) sobre la tabla; cada fila trae f.q (texto a buscar) y f.g (valor del filtro).
  // Filtra ocultando filas (el # sigue siendo el puesto real); la búsqueda y el filtro se conservan al cambiar de medida o de dimensión.
  function tablaCompacta(o) {
    const cuerpo = o.filas.map(f => { const ok = f.ab && f.ab.e != null && f.ab.e >= 0, nom = esc(f.nom);
      return `<tr class="trw"${ok ? ' data-rowbtn' : ''}${f.q != null ? ` data-q="${esc(f.q)}" data-g="${esc(f.g == null ? '' : f.g)}"` : ''}><td class="tp">${f.puesto}</td><th scope="row" class="tn">${ok ? `<button type="button" class="tbn" data-e="${f.ab.e}" data-v="${f.ab.v}" title="Ver el detalle de ${nom}">${nom}</button>` : `<span class="tbn">${nom}</span>`}${f.sub ? `<small class="mute">${esc(f.sub)}</small>` : ''}</th><td class="tc">${f.cel}</td></tr>`; }).join('');
    const bq = o.buscar ? `<div class="tbq" role="search"><input type="search" class="tbq-i" data-tq placeholder="${esc(o.buscar.ph)}" aria-label="${esc(o.buscar.aria || o.buscar.ph)}" value="${esc(st.tq || '')}" autocomplete="off">`
      + (o.buscar.opts && o.buscar.opts.length > 1 ? `<select class="tbq-s" data-tg aria-label="${esc(o.buscar.todas)}">${o.buscar.opts.map(([v, t]) => `<option value="${esc(v)}"${(st.tg || '') === v ? ' selected' : ''}>${esc(t)}</option>`).join('')}</select>` : '')
      + `<small class="mute tbq-n" aria-live="polite"></small></div>` : '';
    return `<div class="tbw"${o.buscar ? ` data-buscar="1" data-pl="${esc(o.buscar.plural)}"` : ''}>${bq}<div class="tscroll" tabindex="0" role="region" aria-label="${esc(o.aria)}"><table class="tbl"><thead><tr><th scope="col" class="tp">#</th><th scope="col" class="tn">${esc(o.una)}</th><th scope="col" class="tc">${esc(o.h3)}</th></tr></thead>`
      + `<tbody>${o.ref ? `<tr class="trw nac"><td class="tp">·</td><th scope="row" class="tn">${esc(o.ref.nom)}</th><td class="tc">${o.ref.cel}</td></tr>` : ''}${cuerpo}</tbody></table></div>`
      + (o.buscar ? `<p class="tbq-vacio mute" hidden>Ninguna coincide con la búsqueda.</p>` : '')
      + (o.pie ? `<p class="tpie">${o.pie}</p>` : '') + (o.nota ? `<small class="mute">${esc(o.nota)}</small>` : '') + `</div>`;
  }
  const nrm = t => String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  function nacFiltra() {   // aplica la búsqueda (st.tq: todas las palabras, sin tildes ni mayúsculas) y el filtro (st.tg) a las tablas con buscador
    const ps = nrm(st.tq).split(/\s+/).filter(Boolean), g = st.tg || '';
    document.querySelectorAll('.tbw[data-buscar]').forEach(w => {
      let n = 0, t = 0;
      w.querySelectorAll('tr.trw[data-q]').forEach(r => { t++; const ok = ps.every(p => r.dataset.q.includes(p)) && (!g || r.dataset.g === g); r.hidden = !ok; if (ok) n++; });
      const c = w.querySelector('.tbq-n'); if (c) c.textContent = ps.length || g ? `${n} de ${t} ${w.dataset.pl}` : '';
      const v = w.querySelector('.tbq-vacio'); if (v) v.hidden = n > 0;
    });
  }
  function nacTablaHtml(v) {
    const c = nacDef(v), M = nacMet(v), N = cfg.nacNav, todas = nacItems(v), a = ((D.dimensiones || {})[c.k] || {}).amplitud || {};
    const cmp = M.ord ? (p, q) => M.ord(p.x, q.x, c) : (p, q) => {
      const va = M.val(p.x), vb = M.val(q.x);
      if (va == null || vb == null) return va == null && vb == null ? c.ord(p.x, q.x) : va == null ? 1 : -1;
      return vb - va || c.ord(p.x, q.x); };
    const filas = todas.map((x, i) => ({x, i})).sort(cmp);
    // dims[k].buscar (opcional) = {ph, todas, q: x => texto donde buscar, g: x => valor del filtro, gl: x => texto de ese valor}
    const B = c.buscar, mp = new Map(); if (B && B.g) todas.forEach(x => { const k = B.g(x); if (k != null && !mp.has(k)) mp.set(k, B.gl(x)); });
    return tablaCompacta({una: c.una, h3: nacTxt(M.h3, a), aria: `${c.plural}: ${nacTxt(M.lbl)}`, nota: N.nota,
      buscar: B ? {ph: B.ph || 'Buscar…', aria: B.aria, plural: c.plural.toLowerCase(), todas: B.todas || 'Todas', opts: [['', B.todas || 'Todas'], ...[...mp].sort((p, q) => String(p[0]).localeCompare(String(q[0])))]} : null,
      filas: filas.map(({x, i}, r) => ({puesto: M.puesto ? M.puesto(x) : r + 1, nom: c.nom(x), sub: c.sub ? c.sub(x) : '', ab: c.abre ? c.abre(x, D) : {v, e: i}, cel: M.cel(x, D),
        q: B ? nrm(B.q(x)) : null, g: B && B.g ? B.g(x) : null})),
      ref: M.nac ? {nom: 'Total nacional', cel: M.nac(D)} : null,
      pie: M.pie ? M.pie(D, {a, plural: c.plural.toLowerCase(), its: todas, k: v}) : ''});
  }
  // dims[v].cruce (opcional): botón extra (data-dm="cruce") en la vista de la dimensión; muestra a la izquierda el cruce del elemento elegido con otra dimensión
  // (p. ej. en Divisiones, la inflación de esa división en cada ciudad). cruce = {lbl: texto del botón, plural, una, h3: texto | D => texto, nota, get: (d, D) => [{nombre, sub, abre: {v, e}, cel}], ref: (d, D) => ({nom, cel}) (opcional)}
  // dims[v].ventana (opcional): un segundo cruce, con el mismo formato (botón data-dm="ven"), p. ej. cuánto subió esa división en cada ciudad en los últimos 4 meses. lbl puede ser D => texto.
  function cruceHtml(v, X = dims[v].cruce) {
    const c = dims[v], d = st.sel[v].d, filas = X.get(d, D) || [];
    if (!filas.length) return `<div class="gwrap"><p class="vacio">Sin detalle de ${esc(X.plural.toLowerCase())} para ${esc(c.nom(d))}.</p></div>`;
    return tablaCompacta({una: X.una, h3: nacTxt(X.h3), aria: `${X.plural}: ${c.nom(d)}`, nota: X.nota, ref: X.ref ? X.ref(d, D) : null,
      filas: filas.map((f, i) => ({puesto: i + 1, nom: f.nombre, sub: f.sub, ab: f.abre, cel: f.cel}))});
  }
  // Contenido de la tarjeta del Top de una dimensión: con cfg.nacNav depende de la medida elegida
  // Preguntas (medidas) como botones 2 × 2 dentro de la tarjeta de la tabla; la activa va rellena
  const nacPreguntasHtml = (k = nacDim()) => { const M = nacMet(k); return `<div class="npreg" role="group" aria-label="Medida">${nacMets(k).map(m => `<button type="button" data-nm="${esc(m.k)}" aria-pressed="${m.k === M.k}">${esc(nacTxt(m.lbl))}</button>`).join('')}</div>`; };
  const topInner = k => cfg.nacNav ? `<h2 class="ctt">${esc(nacDef(k).plural)}</h2>${nacPreguntasHtml(k)}${nacTablaHtml(k)}` : `<h2 class="ctt">Top · ${dims[k].plural}</h2>${topHtml(k)}`;
  function repintaTops() { nacDims().forEach(k => { const el = document.querySelector(`.ctop[data-k="${k}"]`); if (el) el.innerHTML = topInner(k); }); nacFiltra(); }
  // Tras elegir en el nav: escritorio muestra el contenido a la izquierda; en celular el carrusel salta a la ficha activa (la tabla o la primera gráfica)
  function irAContenido() {
    const car = $('.car'); if (!car) return;
    if (!MOV.matches) { car.scrollTo({left: 0}); return; }
    const f = [...car.children].find(x => x.id !== 'hero' && x.style.display !== 'none');
    car.scrollTo({left: f ? f.getBoundingClientRect().left - car.getBoundingClientRect().left + car.scrollLeft : 0});
  }
  // cfg.medidas (opcional) = {nota, metricas: [...mismo formato que cfg.nacNav.metricas]} + dims[v].medidas = true:
  //   en la vista de esa dimensión, sobre el listado del panel derecho va el menú de medidas y el listado pasa a ser la tabla compacta (# · nombre · valor de la medida).
  //   Elegir una fila selecciona el elemento (ficha a la izquierda, sin cambiar de pestaña); el menú se comparte entre las dimensiones con medidas.
  // Desplegables (.mdd): botón con la opción activa + lista flotante. Solo uno abierto a la vez.
  function mddToggle(w, abrir) {
    const bt = w && w.querySelector('.mdd-btn'), ls = w && w.querySelector('.mdd-list'); if (!bt || !ls) return;
    const on = abrir == null ? ls.hidden : abrir;
    if (on) document.querySelectorAll('.mdd-list:not([hidden])').forEach(o => { if (o !== ls) mddToggle(o.closest('.mdd'), false); });
    ls.hidden = !on; bt.setAttribute('aria-expanded', String(on));
    if (on) { const s = ls.querySelector('[aria-selected=true]'); if (s) s.focus({preventScroll: true}); } else if (abrir === false && ls.contains(document.activeElement)) bt.focus({preventScroll: true});
  }
  const mddAbierto = () => document.querySelector('.mdd-list:not([hidden])');
  document.addEventListener('click', e => { const ls = mddAbierto(); if (ls && !e.target.closest('.mdd')) mddToggle(ls.closest('.mdd'), false); });
  document.addEventListener('keydown', e => { const ls = mddAbierto(); if (!ls) return;
    if (e.key === 'Escape') { e.preventDefault(); mddToggle(ls.closest('.mdd'), false); return; }
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { const bs = [...ls.querySelectorAll('button')], i = bs.indexOf(document.activeElement); e.preventDefault();
      bs[(i + (e.key === 'ArrowDown' ? 1 : bs.length - 1)) % bs.length].focus({preventScroll: true}); } });
  // cfg.vistaDD (opcional): las pestañas del header (Nacional · Ciudades · ...) pasan, en escritorio, a un desplegable arriba del panel derecho (la tarjeta del indicador en Nacional, la lista en las demás vistas).
  // Las pestañas del header siguen en el HTML (celular las usa; ahí el desplegable se oculta) y definen las opciones.
  function vddHtml() {
    if (!cfg.vistaDD) return '';
    const bs = [...document.querySelectorAll('header.hd [data-vista]')].filter(x => x.style.display !== 'none'), cur = bs.find(x => x.dataset.vista === st.vista) || bs[0];
    if (bs.length < 2) return '';
    return `<div class="mdd vdd"><button type="button" class="mdd-btn" aria-haspopup="listbox" aria-expanded="false"><span>${esc(cur.textContent.trim())}</span><i class="mdd-ch" aria-hidden="true"></i></button>`
      + `<div class="mdd-list" role="listbox" aria-label="Vista" hidden>${bs.map(x => `<button type="button" role="option" data-vista="${esc(x.dataset.vista)}" aria-selected="${x === cur}">${esc(x.textContent.trim())}</button>`).join('')}</div></div>`;
  }
  const medOn = v => !!(cfg.medidas && dims[v] && dims[v].medidas);
  const medMet = () => { const ms = cfg.medidas.metricas; return ms.find(m => m.k === st.nm) || ms[0]; };
  function medPinta(v) {
    const c = dims[v], M = medMet(), todas = items(v), a = ((D.dimensiones || {})[c.k] || {}).amplitud || {}, mm = $('#mmenu'), l = $('#lista');
    const cmp = M.ord ? (p, q) => M.ord(p.x, q.x, c) : (p, q) => {
      const va = M.val(p.x), vb = M.val(q.x);
      if (va == null || vb == null) return va == null && vb == null ? c.ord(p.x, q.x) : va == null ? 1 : -1;
      return vb - va || c.ord(p.x, q.x); };
    const filas = todas.map((x, i) => ({x, i})).sort(cmp), h3 = nacTxt(M.h3, a);
    if (mm) mm.innerHTML = `<button type="button" class="mdd-btn" id="mddBtn" aria-haspopup="listbox" aria-expanded="false" aria-controls="mddList"><span>${esc(nacTxt(M.lbl))}</span><i class="mdd-ch" aria-hidden="true"></i></button>`
      + `<div class="mdd-list" id="mddList" role="listbox" aria-label="Medida" hidden>${cfg.medidas.metricas.map(m => `<button type="button" role="option" data-nm="${esc(m.k)}" aria-selected="${m.k === M.k}" aria-pressed="${m.k === M.k}">${esc(nacTxt(m.lbl))}</button>`).join('')}</div>`;
    l.innerHTML = tablaCompacta({una: c.una, h3, aria: `${c.plural}: ${nacTxt(M.lbl)}`, nota: cfg.medidas.nota,
      filas: filas.map(({x, i}, r) => ({puesto: M.puesto ? M.puesto(x) : r + 1, nom: c.nom(x), sub: c.sub ? c.sub(x) : '', ab: {v, e: i}, cel: M.cel(x, D)})),
      ref: M.nac ? {nom: 'Total nacional', cel: M.nac(D)} : null,
      pie: M.pie ? M.pie(D, {a, plural: c.plural.toLowerCase(), its: todas, k: v}) : ''});
    document.querySelectorAll('.cl .head small, .cl .clm').forEach(x => { x.textContent = h3; });
    marcar();
  }
  function nacElegir(gm) { st.gm = gm; if (gm !== 'graf') st.nd = gm; hero(); repintaTops(); irAContenido(); carNav(true); }

  // Top: todos los elementos que aumentaron / redujeron frente a hace un año, de mayor a menor cambio
  function topHtml(v) {
    const c = dims[v], G = Gt(v), todas = items(v), its = todas.filter(x => c.vr(x) != null && (!c.topOk || c.topOk(x))), mx = Math.max(...its.map(x => Math.abs(c.vr(x))), 0.01);
    const bloque = k => {
      const arr = (k === 'up' ? its.filter(x => c.vr(x) > 0).sort((a, b) => c.vr(b) - c.vr(a)) : its.filter(x => c.vr(x) < 0).sort((a, b) => c.vr(a) - c.vr(b)));
      const tt = c.topTxt || {}, verbo = k === 'up' ? tt.up || 'aumentaron' : tt.dn || 'redujeron', verbo1 = k === 'up' ? tt.upS || 'aumentó' : tt.dnS || 'redujo';
      const vacio = `${c.ning} ${verbo1} ${tt.vs || 'frente a hace un año'}.`;
      return `<div class="t5"><h2 class="${k}">${c.plural} que ${verbo} <small>(${arr.length})</small></h2>${arr.length ? `<div class="glist" tabindex="0">${arr.map((x, i) => `
        <button class="tr" data-e="${todas.indexOf(x)}" data-v="${v}" title="${esc(c.nom(x))}" aria-pressed="false">
          <span class="rk">${i + 1}</span>
          <span class="nm"><span>${esc(c.nom(x))}</span>${subx(c, x)}<span class="bar"><b class="${k}" style="width:${100 * Math.abs(c.vr(x)) / mx}%"></b></span></span>
          <span class="vl"><strong class="${k}">${flecha(c.vr(x))} ${sg(c.vr(x), G.vd)}${G.vs}</strong><small class="${k}">${c.topSub(x, D)}</small></span></button>`).join('')}</div>` : `<p class="vacio">${vacio}</p>`}</div>`;
    };
    // c.nuevos = {txt: (x, D) => texto}: los elementos sin variación posible (sin registro hace un año) van aparte, en un desplegable
    const sin = c.nuevos ? todas.filter(x => c.vr(x) == null && (!c.nuevos.filtro || c.nuevos.filtro(x))).sort((a, b) => c.val(b) - c.val(a)) : [];
    const nuevos = sin.length ? `<details class="nuevos"><summary>${sin.length} ${(sin.length === 1 ? c.una : c.plural).toLowerCase()} ${c.nuevos.sum || 'sin registro hace un año'}</summary><div class="glist" tabindex="0">${sin.map(x => `
        <button class="tr" data-e="${todas.indexOf(x)}" data-v="${v}" title="${esc(c.nom(x))}" aria-pressed="false">
          <span class="rk">•</span>
          <span class="nm"><span>${esc(c.nom(x))}</span>${subx(c, x)}</span>
          <span class="vl"><strong>${esc(c.nuevos.txt ? c.nuevos.txt(x, D) : c.valTxt(x))}</strong></span></button>`).join('')}</div></details>` : '';
    return `<div class="gwrap"><div class="tres">${bloque('up')}${bloque('dn')}</div>${nuevos}
      <p class="ref">${(typeof c.topRef === 'function' ? c.topRef(D) : c.topRef) || `Cambio frente a hace un año${G.vs.trim() === 'pp' ? ' en puntos porcentuales (pp)' : ''}. Toca un elemento para ver su detalle.`}</p></div>`;
  }

  function serie() {
    if (esCombo() || esFoco() || esTres()) return;
    const s = cur();
    const anual = !!(s.anios && s.anios.length > 1), dat = anual ? s.anios : s.datos || [];   // años móviles si hay al menos 2
    if (st.vista === 'gen') {
      // cfg.tabsGen (opcional): pestañas en la primera tarjeta de Nacional. [{lbl, titulo: D => texto, datos: D => puntos, anual?, ov?: obj | D => obj}]; una sin 'datos' deja la gráfica de 12 meses de siempre
      const tg = cfg.tabsGen, gi = tg ? Math.min(st.gn || 0, tg.length - 1) : 0, t = tg && tg[gi], h = $('#c12T');
      if (tg) document.querySelectorAll('[data-gn]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.gn === gi));
      if (t && t.datos) {
        if (h) h.textContent = typeof t.titulo === 'function' ? t.titulo(D) : t.titulo;
        $('#c12').innerHTML = graf(t.datos(D) || [], false, 'nac', !!t.anual, typeof t.ov === 'function' ? t.ov(D) : t.ov);
      } else { if (h) h.innerHTML = tit('c12', 'Últimos 12 meses'); $('#c12').innerHTML = graf(dat, false, 'nac', anual); }
      $('#cmm').innerHTML = graf(D.serie.mismo_mes || [], true, 'nac'); return;
    }
    // dims[v].graficas (opcional): varias gráficas por elemento en UNA tarjeta con pestañas
    // [{lbl, titulo: (D, s) => texto, datos: d => puntos, mm?, anual?, ov?}]
    const ct = dims[st.vista];
    if (ct && ct.trayMes) {   // Trayectoria: las mismas dos gráficas de Nacional (12 meses y mismo mes por año), ahora del elemento elegido
      const t1 = $('#chartT'), t2 = $('#chart2T');   // el título lleva el nombre del elemento elegido
      if (t1) t1.innerHTML = `${tit('c12', 'Últimos 12 meses')} · ${esc(s.nombre)}`;
      if (t2) t2.innerHTML = `${tit('cmm', 'Mismo mes por año')} · ${esc(s.nombre)}`;
      $('#chart').innerHTML = graf(s.datos || [], false, 'ent');
      const m = $('#chart2'); if (m) m.innerHTML = graf((ct.trayMes.mm ? ct.trayMes.mm(s.d) : s.d.serie_mismo_mes) || [], true, 'ent');
      return;
    }
    const gs = dims[st.vista] && dims[st.vista].graficas;
    if (gs) {
      const gi = Math.min(st.gtab || 0, gs.length - 1), g = gs[gi];
      document.querySelectorAll('[data-gtab]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.gtab === gi));
      $('#serieT').innerHTML = `<span class="serTx">${esc(typeof g.titulo === 'function' ? g.titulo(D, s) : g.titulo)}</span>`;
      $('#chart').innerHTML = graf(g.datos(s.d) || [], !!g.mm, 'ent', !!g.anual, typeof g.ov === 'function' ? g.ov(s.d) : g.ov);
      return;
    }
    $('#serieT').innerHTML = `<span class="serTx">${tit('ent', anual ? PM.card : 'Últimos 12 meses')}</span>`;
    $('#chart').innerHTML = graf(dat, false, 'ent', anual);
  }

  // x.textoNm === false (vistas v4.39 / v5.0: Focos y dimensiones): el texto ya viene con los nombres propios bien escritos ("El Retorno", "La Macarena"); nm() los pasaría a minúscula a mitad de oración
  function hallazgosHtml() {
    return `<div class="hz">${hallaz().map(x => `
      <div class="card ${/_(alt[ao]|sube)$/.test(x.tipo) ? 'sube' : /_baj[ao]$/.test(x.tipo) ? 'baja' : ''}">
        <h3>${esc(x.titulo)}</h3><p>${esc(x.textoNm === false ? x.texto : nm(x.texto))}</p></div>`).join('')}</div>`;
  }

  // anual = true: puntos = años móviles de 12 meses (p. ej. Nov–Oct); se comparan con el año móvil anterior (var_anual_pct / valor_hace_12), sin banda
  function grafica(d, mm, ctx, anual, ov) {
    const G = (g => ov ? {...g, ...ov} : g)((g => anual ? {vd: 1, ...g, vf: 'var_anual_pct', useBanda: false, refKey: 'valor_hace_12', refLbl: PM.ant,
      ley: `<span class="up">●</span> por encima del ${PM.ant} &nbsp; <span class="dn">●</span> por debajo`, ...(g.anual || {})} : g)(Gt((cur() || {}).tipo)));
    if (d.length < 2) return '<p class="mute">Sin datos suficientes.</p>';
    const barY = !!(anual && G.barras);   // años móviles como barras verticales (una por año móvil)
    // Barras agrupadas: si los puntos de serie_anios traen temas = [{nombre, valor, var_anual_pct?, unidad?}, ...], cada año lleva una barra por tema (mismos ejes y escala)
    const grupos = barY && d.some(p => Array.isArray(p.temas) && p.temas.length > 1), TC = ['#12303d', '#5f8da3', '#b9cfda'];
    // G.escalaPropia (opcional): los temas tienen unidades distintas (t, laboratorios...), así que cada tema usa su propia escala (la altura es relativa a su máximo) y la cifra de cada barra es el valor real
    const mxT = grupos && G.escalaPropia ? d.find(p => p.temas).temas.map((_, j) => Math.max(0, ...d.map(p => ((p.temas || [])[j] || {}).valor || 0))) : null,
      vy = (j, v) => mxT ? (mxT[j] ? (v || 0) / mxT[j] : 0) : (v || 0), fv = (t, v) => fmt(v || 0, t.dec != null ? t.dec : dec);
    const dec = dcv(grupos ? d.flatMap(p => (p.temas || []).map(t => ({valor: t.valor}))) : d, ctx), un = ucv(ctx, d);
    // Mismo mes por año: la variación frente al año anterior se calcula (diferencia entre años consecutivos) si el JSON no la trae
    d = d.map((p, i) => ({...p, _v: !mm ? p[G.vf] : p[G.vf] != null ? p[G.vf] : (G.calcMM && i ? +(p.valor - d[i - 1].valor).toFixed(4) : null)}));
    const vmm = mm && d.some(p => p._v != null), yoy = !mm && d.some(p => p._v != null), var2 = !!anual && yoy && !grupos;   // var2: la variación vs. el año móvil anterior va bajo cada etiqueta
    // Ventana que cruza de año (p. ej. "Oct 25–Feb 26"): el rango lleva dos años y va en dos líneas también en escritorio, con el margen inferior de celular
    const cruza = !!barY && !G.compacto && !G.mini && d.some(p => /\d{2}–/.test(p.rango || p.mes || ''));
    const W = G.ancho || 520, H = G.mini ? (G.alto || 150) : G.compacto ? (G.alto || 128) : MOV.matches ? 190 : (G.alto || 250), L = barY ? (G.mini ? 6 : 16) : vmm ? 40 : anual ? 56 : 24, R = barY ? (G.mini ? 6 : 16) : vmm ? 40 : anual ? 56 : 24, T = G.mini ? 22 : G.compacto ? 18 : 30, B = G.mini ? (W < 220 ? 48 : 62) : G.compacto ? 38 : vmm || var2 ? (barY && (MOV.matches || cruza) ? 66 : 58) : grupos && MOV.matches && d.some(p => (p.rango || p.mes || '').length > 11) ? 50 : 34, paso = d.length > 13 ? Math.ceil(d.length / 8) : 1;
    const vs = mxT ? [0, 1] : grupos ? d.flatMap(p => p.temas.map(t => t.valor || 0)) : d.map(p => p.valor), mn = Math.min(...vs), mx = Math.max(...vs);
    // Barras apiladas Colombia / Exterior (opcional): si los puntos traen colombia y exterior, la escala arranca en 0 y la línea queda sobre el tope de cada barra
    const bars = !mm && d.some(p => p.colombia != null && p.exterior != null);
    const lo = bars || barY ? 0 : mn - (mx - mn || 1) * .25, hi = bars || barY ? (mx || 1) * 1.14 : mx + (mx - mn || 1) * .25;
    const x = i => barY ? L + (i + .5) * (W - L - R) / d.length : L + i * (W - L - R) / (d.length - 1), y = v => T + (H - T - B) * (1 - (v - lo) / (hi - lo));
    const th = G.useBanda && D && D.hero && D.hero.banda_pct != null ? D.hero.banda_pct : 0.004;
    const col = n => n > th ? 'var(--up-l)' : n < -th ? 'var(--dn-l)' : 'var(--ink)';
    const colT = n => n > th ? 'var(--up-t)' : n < -th ? 'var(--dn-t)' : 'var(--ink)';
    let seg = '', pts = '', lab = '', brs = '';
    if (bars) {
      const bw = Math.min(anual ? 64 : 30, (W - L - R) / d.length * .62), y0 = y(0), cC = '#cfdce3', cE = '#5f8da3';
      brs += `<line x1="${L - 6}" y1="${y0}" x2="${W - R + 6}" y2="${y0}" stroke="#dfe6ea" stroke-width="1.5"/>`;
      d.forEach((p, i) => {
        const col = p.colombia || 0, ext = p.exterior || 0, yc = y(col), yt = y(col + ext);
        const tt = `<title>${esc(p.mes)}${anual ? '' : ' ' + p.anio}: Colombia ${fmt(col, dec)}${un} · Exterior ${fmt(ext, dec)}${un}</title>`;
        brs += `<g>${tt}<rect x="${x(i) - bw / 2}" y="${yc}" width="${bw}" height="${Math.max(0, y0 - yc)}" fill="${cC}" rx="2"/>`
          + (ext > 0 ? `<rect x="${x(i) - bw / 2}" y="${yt}" width="${bw}" height="${Math.max(0, yc - yt)}" fill="${cE}" rx="2"/>` : '') + '</g>';
      });
    }
    const bwY = barY ? Math.min(64, (W - L - R) / d.length * .62) : 0;
    if (barY) brs += `<line x1="${L}" y1="${y(0)}" x2="${W - R}" y2="${y(0)}" stroke="#dfe6ea" stroke-width="1.5"/>`;
    d.forEach((p, i) => {
      if (i && !barY) seg += `<line x1="${x(i - 1)}" y1="${y(d[i - 1].valor)}" x2="${x(i)}" y2="${y(p.valor)}" stroke="${yoy ? '#aebfc8' : p.valor > d[i - 1].valor ? 'var(--up-l)' : 'var(--dn-l)'}" stroke-width="${yoy ? 3 : 3.5}" stroke-linecap="round"/>`;
      const et = p.rango || p.mes || '', ult = i === d.length - 1, cp = (yoy || vmm) && p._v != null ? col(p._v) : null;
      const rk = G.refKey || 'valor_hace_12', tip = yoy && p[rk] != null ? `<title>${esc(p.rango || p.mes)}${anual ? '' : ' ' + p.anio}: ${fmt(p.valor, dec)}${un} · ${G.refLbl || 'hace un año'}: ${fmt(p[rk], rk === 'ref_12m' && dec === 0 ? 1 : dec)}${un} (${sg(p._v, G.vd)}${G.vs})</title>`
        : vmm && p._v != null ? `<title>${p.anio}: ${fmt(p.valor, dec)}${un} (${sg(p._v, G.vd)}${G.vs} vs. el año anterior)</title>` : '';
      if (barY && grupos) {
        const ts = p.temas || [], nT = ts.length || 1, gw = Math.min(nT * 36, (W - L - R) / d.length * .86), bw = gw / nT - 3, bx = j => x(i) - gw / 2 + j * gw / nT + 1.5;
        brs += `<g>${ts.map((t, j) => `<rect x="${bx(j)}" y="${y(vy(j, t.valor))}" width="${bw}" height="${Math.max(0, y(0) - y(vy(j, t.valor)))}" fill="${TC[j % TC.length]}" rx="2"><title>${esc(et)} · ${esc(t.nombre)}: ${fv(t, t.valor)}${t.unidad ? ' ' + esc(t.unidad) : un}${t.var_anual_pct != null ? ` (${sg(t.var_anual_pct, 1)} % vs. ${PM.ant})` : ''}</title></rect>`).join('')}</g>`;
        lab += ts.map((t, j) => `<text class="v" x="${bx(j) + bw / 2}" y="${y(vy(j, t.valor)) - 5}" text-anchor="middle" style="font-size:${MOV.matches ? 14 : 12}px">${fv(t, t.valor)}</text>`).join('');
      } else if (barY) brs += `<g>${tip || `<title>${esc(p.rango || p.mes)}: ${fmt(p.valor, dec)}${un}</title>`}<rect x="${x(i) - bwY / 2}" y="${y(p.valor)}" width="${bwY}" height="${Math.max(0, y(0) - y(p.valor))}" fill="${cp || '#aebfc8'}" rx="3"/></g>`;
      else pts += `<circle cx="${x(i)}" cy="${y(p.valor)}" r="${ult ? 7 : 4.5}" fill="${ult ? '#fff' : cp || 'var(--ink)'}" stroke="${ult ? cp || 'var(--acc)' : 'none'}" stroke-width="3.5">${tip}</circle>`;
      if (!grupos && (mm || anual || i === 0 || ult || p.valor === mx || p.valor === mn))
        lab += `<text class="v" x="${x(i)}" y="${y(p.valor) - (G.mini || G.compacto ? 6 : 12)}" text-anchor="${anual ? 'middle' : i === 0 ? 'start' : ult ? 'end' : 'middle'}"${G.mini ? ' style="font-size:11px"' : G.compacto ? ' style="font-size:12px"' : ''}>${fmt(p.valor, dec)}</text>`;
      // Miniatura: columna ancha -> "Jun–Oct" / "22" en dos líneas; columna angosta (< 40 px por barra) -> solo el año (el rango va en el título) y variaciones en dos filas alternas
      if (G.mini) { const ix = et.lastIndexOf(' '), a1 = ix > 0 ? et.slice(0, ix) : et, a2 = ix > 0 ? et.slice(ix + 1) : '', y0 = H - B;
        lab += W < 220 ? `<text x="${x(i)}" y="${y0 + 14}" text-anchor="middle" style="font-size:10px">${esc(a2 || a1)}</text>`
          : `<text text-anchor="middle" style="font-size:10px"><tspan x="${x(i)}" y="${y0 + 24}">${esc(a1)}</tspan><tspan x="${x(i)}" y="${y0 + 36}">${esc(a2)}</tspan></text>`; }
      else if ((d.length - 1 - i) % paso === 0) lab += barY && !G.compacto && et.includes('–') && ((MOV.matches && et.length > 11) || /\d{2}–/.test(et))   // celular, o rango que cruza de año: el rango va en dos líneas
        ? `<text x="${x(i)}" text-anchor="middle"><tspan x="${x(i)}" y="${grupos ? H - 22 : H - 40}">${esc(et.split('–')[0])}–</tspan><tspan x="${x(i)}" y="${grupos ? H - 8 : H - 26}">${esc(et.split('–')[1])}</tspan></text>`
        : `<text x="${x(i)}" y="${G.compacto ? H - 20 : vmm || var2 ? H - 30 : H - 8}" text-anchor="middle"${G.compacto ? ' style="font-size:12px"' : ''}>${mm || G.compacto ? p.anio : esc(et)}</text>`;
      if (G.mini && var2 && p._v != null) lab += `<text class="v" x="${x(i)}" y="${W < 220 ? H - B + 27 + (i % 2) * 11 : H - 8}" text-anchor="middle" style="fill:${colT(p._v)};font-size:${W < 220 ? 9 : 10}px">${sg(p._v, W < 220 || Math.abs(p._v) >= 100 ? 0 : 1)}%</text>`;
      else if (var2 && p._v != null) lab += `<text class="v" x="${x(i)}" y="${G.compacto ? H - 5 : H - 9}" text-anchor="middle" style="fill:${colT(p._v)};font-size:${G.compacto ? 14.5 : 15}px">${sg(p._v, 1)}${G.vs}</text>`;
      if (vmm && p._v != null) lab += `<text class="v" x="${x(i)}" y="${H - 9}" text-anchor="middle" style="fill:${colT(p._v)};font-size:15px">${sg(p._v, 1)}${G.vs}</text>`;
    });
    const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Serie de ${mm ? 'años' : anual ? PM.card.toLowerCase() : 'meses'}">${brs}${seg}${pts}${lab}</svg>`;
    const nota = t => `<p class="ref" style="margin:2px 0 0;font-size:13px">${t}</p>`;
    if (vmm) return `<div class="gf">${svg}${nota(G.mmNota || 'Cifra sobre cada punto: valor del mes · debajo del año: cambio frente al año anterior' + (G.calcMM ? ' (calculado)' : ''))}</div>`;
    const leyB = bars ? nota('<span style="color:#cfdce3">■</span> Colombia &nbsp; <span style="color:#5f8da3">■</span> Exterior &nbsp; (barras apiladas: suman el total del ' + (anual ? 'año móvil' : 'mes') + ')') : '';
    if (grupos) return `<div class="gf">${svg}${nota(d.find(p => p.temas).temas.map((t, j) => `<span style="color:${TC[j % TC.length]}">■</span> ${esc(t.nombre)}`).join(' &nbsp; ') + (mxT ? '<br>Cada variable con su propia escala: la altura es relativa a su máximo y la cifra es el valor real' : ''))}</div>`;
    return yoy ? `<div class="gf">${svg}${nota(G.ley || '<span class="up">●</span> por encima del mismo mes del año anterior &nbsp; <span class="dn">●</span> por debajo')}${leyB}</div>` : bars ? `<div class="gf">${svg}${leyB}</div>` : svg;
  }

  window.addEventListener('resize', () => { if (D) fxAlign(); });
  // tablas de Nacional: tocar cualquier parte de la fila equivale a tocar el nombre (el click global solo atiende botones)
  document.addEventListener('click', e => {
    const tr = e.target.closest('tr[data-rowbtn]'); if (!tr || e.target.closest('button')) return;
    const b = tr.querySelector('button[data-e]'); if (b) b.click();
  });
  document.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || !D) return;
    if (b.classList.contains('mdd-btn')) { mddToggle(b.closest('.mdd')); return; }   // desplegables de vista / medida
    if (b.closest('.mdd-list')) mddToggle(b.closest('.mdd'), false);   // al elegir una opción se cierra; la acción de la opción sigue abajo
    if (b.dataset.pn != null && cfg.panorama) {   // botones de Panorama (Incautación / Base / Destrucción): todo el panel sigue al tema elegido
      const k = cfg.panorama.dim, x = items(k).find(i => i.codigo === b.dataset.pn); if (x) { st.sel[k] = entSerie(k, x); panoramaPaint(); } return; }
    if (b.dataset.ptog != null || b.dataset.pback != null) {   // países del exterior: cambio de vista dentro de la tarjeta (cifras del mes <-> lista de países)
      const fo = $('#fxFoco'), bd = $('#fxPaisBody'), tg = fo.querySelector('[data-ptog]'), bk = fo.querySelector('[data-pback]'), abrir = b.dataset.ptog != null;
      if (!bd || !tg || !bk) return;
      fo.classList.toggle('fx-vpais', abrir); bd.hidden = !abrir; bk.hidden = !abrir; tg.setAttribute('aria-expanded', String(abrir));
      (abrir ? bk : tg).focus(); return; }
    if (b.dataset.xsel != null) {   // tarjetas Colombia / Exterior: alternan la lista de abajo entre Departamentos y Países del exterior
      const fo = $('#fxFoco'), ext = b.dataset.xsel === 'ext' && !!fo.querySelector('[data-xsel="ext"]'); fo.classList.toggle('fx-vext', ext); { const tp = $('#top'); if (tp && tp.classList.contains('tm')) tp.classList.toggle('fx-vext', ext); }
      fo.querySelectorAll('[data-xsel]').forEach(k => { const on = (k.dataset.xsel === 'ext') === ext; k.setAttribute('aria-pressed', String(on)); });
      fxAlign(); return; }
    if (b.dataset.fxd != null) { const r = $('#fxV12 .fx-rail'), m = r && r.children[+b.dataset.fxd]; if (m) r.scrollTo({left: m.offsetLeft - r.children[0].offsetLeft, behavior: 'smooth'}); return; }   // puntos del carrusel de trayectoria (Por tema)
    if (b.dataset.dpd != null) { const r = $('#dpGs .dp-3'), m = r && r.children[+b.dataset.dpd]; if (m) r.scrollTo({left: m.offsetLeft - r.children[0].offsetLeft, behavior: 'smooth'}); return; }   // puntos del carrusel de gráficas (Dptos)
    if (b.dataset.dtab != null) { st.dtab = b.dataset.dtab; tresTabs(); return; }   // botones Trayectoria / mes de Dptos
    if (b.dataset.fvt != null) { st.fxv = b.dataset.fvt; focoPaint(); return; }   // pestañas del panel superior
    if (b.dataset.ftab != null) { st.fxt = +b.dataset.ftab; focoTray(); return; }   // pestañas de la trayectoria temporal (vista con foco)
    if (b.dataset.ctab != null) { st.ctab = b.dataset.ctab; comboPaint(); return; }   // pestañas de la tarjeta superior (combo)
    if (b.dataset.vista) { if (b.dataset.vista === st.vista) return; st.vista = b.dataset.vista; st.htab = 'ent'; st.ctab = 'serie'; st.fxt = 0; st.fxv = '12m'; st.dtab = 'mes'; st.dm = 'tray'; render(); $('#app').scrollTo({top: 0}); return; }
    if (b.dataset.dm != null) {   // Trayectoria / Último mes procesado (vistas por dimensión con dims[v].trayMes)
      st.dm = b.dataset.dm; const t = $('#top'); if (t) t.dataset.dm = st.dm;
      document.querySelectorAll('button[data-dm]').forEach(x => x.setAttribute('aria-pressed', x.dataset.dm === st.dm)); return; }
    if (cfg.medidas && b.dataset.nm != null) {   // menú de medidas sobre el listado (dims[v].medidas)
      st.nm = b.dataset.nm; if (medOn(st.vista)) { lista(); const n = document.querySelector(`#mmenu button[data-nm="${st.nm}"]`); if (n) n.focus({preventScroll: true}); } return; }
    if (cfg.nacNav && b.dataset.nm != null) {   // lista de medidas de Nacional (siempre visible): elegir una muestra su tabla en la dimensión activa (Divisiones si estaba el Historial)
      st.nm = b.dataset.nm; nacElegir(nacDim()); const n = document.querySelector(`.ctop[data-k="${nacDim()}"] .npreg [data-nm="${st.nm}"]`); if (n) n.focus({preventScroll: true}); return; }
    if (cfg.nacNav && b.dataset.nd != null) { nacElegir(b.dataset.nd); return; }   // conmutador Divisiones | Ciudades (Nacional con cfg.nacNav)
    if (cfg.nacNav && b.dataset.gm === 'graf') { nacElegir('graf'); return; }      // Historial
    if (b.dataset.gm != null) { st.gm = b.dataset.gm; hero(); const c = $('.car'); if (c) c.scrollTo({left: 0}); carNav(true); return; }   // Gráficas / Top de cada dimensión (Nacional)
    if (b.dataset.gn != null) { st.gn = +b.dataset.gn; serie(); return; }   // pestañas de la primera tarjeta de Nacional
    if (b.dataset.gtab != null) { st.gtab = +b.dataset.gtab; serie(); return; }   // pestañas de gráficas
    if (b.dataset.htab) { st.htab = b.dataset.htab; hero(); const c = $('.car'); if (c) c.scrollTo({left: 0, behavior: 'smooth'}); return; }
    if (b.dataset.e != null) {
      const v = b.dataset.v || st.vista;   // desde los Top de Nacional se abre el detalle en la pestaña de esa dimensión
      st.sel[v] = entSerie(v, items(v)[b.dataset.e]); st.htab = 'ent'; st.ctab = 'serie';
      if (st.vista !== v) { st.vista = v; st.dm = 'tray'; render(); $('#app').scrollTo({top: 0}); return; }
    } else return;
    marcar(); hero(); serie();
  });
  document.addEventListener('input', e => { if (e.target.matches && e.target.matches('input[data-tq]')) { st.tq = e.target.value; nacFiltra(); } });   // buscador de las tablas de Nacional (dims[k].buscar)
  document.addEventListener('change', e => { if (e.target.matches && e.target.matches('select[data-tg]')) { st.tg = e.target.value; nacFiltra(); } });
  document.addEventListener('change', e => {
    if (D && e.target.id === 'fxSelect' && dims[st.vista]) { const v = st.vista; st.sel[v] = entSerie(v, items(v)[e.target.value]); st.htab = 'ent'; st.ctab = 'serie'; marcar(); hero(); serie(); return; }
    if (!D || e.target.id !== 'selLista' || !dims[st.vista]) return;
    const v = st.vista; st.sel[v] = entSerie(v, items(v)[e.target.value]); st.htab = 'ent'; st.ctab = 'serie';
    marcar(); hero(); serie();
  });
}
window.AV = {init, esc, fmt, sg, cls, flecha, nm, vp, carNav};
})();
