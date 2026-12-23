/* asivamos.js: único JS del sitio. 1: menú. 2: motor común. 3: configuración por página (según <html data-pg>). */

/* ===================== MENÚ ===================== */
/* Menú principal (rayitas): para agregar o reordenar opciones, edita OPCIONES */
(function () {
  const OPCIONES = [['Tendencia', '../index.html'], ['Economía', 'economia.html'], ['Inflación', 'inflacion.html'], ['Desempleo', 'desempleo.html'],
    ['Narcotráfico', 'narcotrafico.html'], ['Criminalidad', 'crimen.html'], ['Terrorismo', 'terrorismo.html']];
  const box = document.querySelector('header.hd .hd-left'); if (!box) return;
  const actual = document.documentElement.dataset.pg + '.html';
  box.insertAdjacentHTML('afterbegin', `<div class="nmenu">
    <button type="button" class="nmenu-btn" aria-label="Menú" aria-expanded="false" aria-controls="nmenuList"><i></i></button>
    <nav class="nmenu-list" id="nmenuList" aria-label="Secciones" hidden>${OPCIONES.map(([t, u]) => `<a href="${u}"${u === actual ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav></div>`);
  const m = box.querySelector('.nmenu'), b = m.querySelector('button'), l = m.querySelector('nav');
  const abrir = on => { l.hidden = !on; b.setAttribute('aria-expanded', String(on)); };
  b.addEventListener('click', () => abrir(l.hidden));
  document.addEventListener('click', e => { if (!m.contains(e.target)) abrir(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && !l.hidden) { abrir(false); b.focus(); } });
})();


/* ===================== 1. MOTOR ===================== */
const AV = (function () {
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
const carFichas = c => [...c.children].filter(x => getComputedStyle(x).display !== 'none')
  .sort((a, b) => a.offsetLeft - b.offsetLeft).filter((x, i, l) => !i || x.offsetLeft !== l[i - 1].offsetLeft);
function carNav(forzar) {
  const c = $('.car'), n = $('#cnav'); if (!c || !n) return;
  const f = carFichas(c), i = Math.max(0, Math.min(f.length - 1, Math.round(c.scrollLeft / dosPaso(c))));
  const clave = f.map(x => x.dataset.lbl).join('|') + '#' + i;
  if (!forzar && n.dataset.k === clave) return;
  n.dataset.k = clave;
  const a = f[i - 1], b = f[i + 1];
  const nom = x => document.body.dataset.avVista === 'ciu' && x.classList.contains('cs1') ? 'Gráficas' : x.dataset.lbl;
  n.innerHTML = `<button type="button" data-cdir="-1"${a ? '' : ' disabled'} aria-label="Anterior">${a ? '‹ ' + esc(nom(a)) : ''}</button>
    <span class="cd" aria-hidden="true">${f.map((_, k) => `<i class="${k === i ? 'on' : ''}"></i>`).join('')}</span>
    <button type="button" data-cdir="1"${b ? '' : ' disabled'} aria-label="Siguiente">${b ? esc(nom(b)) + ' ›' : ''}</button>`;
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
  // dims[v].porTema (opcional) = {lista: [{c, l}], def}: la dimensión trae un listado POR TEMA (D.dimensiones[k].por_tema[c] = {ventana, items}) y un selector de tema (st.tdep)
  // dentro de la vista.
  // Solo cuentan los temas que el JSON trae (D.dimensiones[k].por_tema[c]): un tema informativo ausente no aparece en el selector ni se puede elegir.
  const temasDep = c => { const pt = ((D && D.dimensiones) || {})[c.k]; const l = c.porTema.lista.map(t => t.c), hay = pt && pt.por_tema ? pt.por_tema : null; return hay ? l.filter(t => hay[t]) : l; };
  const tdepDe = c => { if (!c.porTema) return null; const l = temasDep(c); return l.includes(st.tdep) ? st.tdep : l.includes(c.porTema.def) ? c.porTema.def : l[0]; };
  const items = v => { const dd = (D.dimensiones || {})[dims[v].k] || {}, t = tdepDe(dims[v]); return (t ? ((dd.por_tema || {})[t] || {}).items : dd.items) || []; };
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
  const med = c => typeof c.medida === 'function' ? c.medida(D, tdepDe(c)) : c.medida;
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

  // Cada tema puede traer su propio mes (D.periodo_temas). Si coinciden, el título y la pestaña nombran el mes de siempre;
  // si difieren, el título lleva el mes de cada tema (cfg.etqTemas = {codigo: 'Texto corto'}, p. ej. "Coca Nov · Base Oct") y la pestaña el rango de meses (p. ej. "Oct–Nov").
  const mesUnico = D => { const pt = Object.values((D && D.periodo_temas) || {}); return pt.every(p => p.anio === pt[0].anio && p.mes_num === pt[0].mes_num); };
  const abr3 = m => { const t = String(m || '').trim(); return t ? t.charAt(0).toUpperCase() + t.slice(1, 3).toLowerCase() : ''; };
  const mesesTemas = D => cfg.etqTemas && !mesUnico(D) ? Object.entries(cfg.etqTemas).filter(([c]) => D.periodo_temas[c]).map(([c, l]) => `${l} ${abr3(D.periodo_temas[c].mes_nombre)}`).join(' · ') : '';
  const rangoMeses = D => { const pt = Object.values(D.periodo_temas || {}).sort((a, b) => (a.anio * 12 + a.mes_num) - (b.anio * 12 + b.mes_num)); return pt.length ? `${abr3(pt[0].mes_nombre)}–${abr3(pt[pt.length - 1].mes_nombre)}` : 'Último mes'; };
  function titulo() {
    const p = D.periodo || {}, norm = t => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    const busca = t => (norm(t).match(/\b(ene|feb|mar|abr|may|jun|jul|ago|sep|oct|nov|dic)[a-z]*\b/) || [])[1];
    const m = mesUnico(D) ? (busca(p.mes_nombre) || busca(p.etiqueta)) : null, t = $('#hdTitle');
    const mt = m ? '' : mesesTemas(D);
    t.textContent = m ? `${cfg.title} - ${m[0].toUpperCase()}${m.slice(1)}` : mt ? `${cfg.title} - ${mt}` : cfg.title;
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
    if (cfg.tabMes && D && D.periodo && D.periodo.mes_nombre) document.querySelectorAll(`[data-vista="${cfg.tabMes}"]`).forEach(b => { b.textContent = mesUnico(D) ? D.periodo.mes_nombre : rangoMeses(D); });   // p. ej. Por tema -> Octubre (si los temas llegan a meses distintos: el rango, p. ej. 'Oct–Nov')
    if (v === 'gen') {
      // Carrusel: Indicador → Últimos 12 meses → Mismo mes por año → Top de cada dimensión
      const tops = nacHist() ? '' : (cfg.nacNav ? nacDims() : K.filter(hayTop)).map(k => { const pl = cfg.nacNav ? nacDef(k).plural : dims[k].plural, lb = cfg.nacNav ? pl : 'Top ' + pl.toLowerCase(); return `
        <section class="card ctop" data-k="${k}" data-lbl="${lb}" aria-label="${lb}">${topInner(k)}</section>`; }).join('');
      $('#app').innerHTML = `
      <div class="top g${nacHist() ? ' nh' : ''}" id="top">
        ${cfg.nacNav && cfg.estandar && !nacHist() ? '<div class="dm-btns" id="nbar" role="group" aria-label="Contenido de Nacional"></div>' : ''}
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
      // dims[v].panelNac (opcional, con trayMes y cfg.nacNav; solo escritorio): el panel derecho trae dos botones, General (el menú de preguntas de Nacional de esta sección) | Por <sección> (la lista de siempre).
      // Elegir una pregunta muestra a la izquierda la tabla de Nacional de la sección (data-dm="nac"); elegir un ítem o un botón de la barra vuelve a las gráficas o a la ficha
      const md = !!(c.trayMes && c.panelNac && cfg.nacNav), dmb = c.trayMes ? `<button type="button" data-dm="tray" aria-pressed="${(st.dm || 'tray') === 'tray'}">${esc(c.trayMes.lbl || 'Trayectoria')}</button>${c.trayMes.sinMes ? '' : `<button type="button" data-dm="mes" aria-pressed="${st.dm === 'mes'}">${esc(typeof c.trayMes.mes === 'function' ? c.trayMes.mes(D) : c.trayMes.mes || 'Último mes procesado')}</button>`}${c.cruce ? `<button type="button" data-dm="cruce"${c.ventanaSub && c.ventana ? ' data-dmg="cruce,ven"' : ''} aria-pressed="${c.ventanaSub && c.ventana ? (st.dm === 'cruce' || st.dm === 'ven') : st.dm === 'cruce'}">${esc(c.cruce.lbl)}</button>` : ''}${c.ventana && !c.ventanaSub ? `<button type="button" data-dm="ven" aria-pressed="${st.dm === 'ven'}">${esc(nacTxt(c.ventana.lbl))}</button>` : ''}${c.lista ? `<button type="button" data-dm="lis" aria-pressed="${st.dm === 'lis'}">${esc(c.lista.lbl)}</button>` : ''}` : '';
      const clb = md ? `<button type="button" data-cl="menu" aria-pressed="${st.cl === 'menu'}">General</button><button type="button" data-cl="lista" aria-pressed="${st.cl !== 'menu'}">${esc(tit0(c))}</button>` : '';
      $('#app').innerHTML = `
      <div class="top${c.combo ? ' cbx' : ''}${c.selDer ? ' sel-der' : ''}" id="top">
        ${md ? `<div class="dm-btns swp" role="group" aria-label="Panel">${clb}</div>` : c.trayMes ? `<div class="dm-btns" role="group" aria-label="Contenido">${dmb}</div>` : ''}
        <section class="card cl"${c.listaSimple ? ' data-simple="1"' : ''} aria-label="${esc(tit0(c))}">
          ${md ? `<div class="cl-sw" role="group" aria-label="Contenido">${dmb}</div><div class="pn npreg" role="group" aria-label="Pregunta">${panelPreg(v)}</div>` : ''}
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
          ${md ? `<section class="card cg" id="heroNac" data-lbl="Todas" aria-label="Todas las ${esc(c.plural.toLowerCase())}"></section>` : ''}
          ${c.cruce ? `<section class="card cg" id="heroCruce" data-lbl="${esc(c.cruce.plural)}" aria-label="${esc(c.cruce.plural)}"></section>` : ''}
          ${c.lista ? `<section class="card cg" id="heroLis" data-lbl="${esc(c.lista.plural)}" aria-label="${esc(c.lista.plural)}"></section>` : ''}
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
      if (c.trayMes) { st.dm = st.dm || 'tray'; $('#top').dataset.dm = st.dm; if (md) { $('#top').dataset.cl = st.cl === 'menu' ? 'menu' : 'lista'; if (st.dm === 'nac') nacPanelPaint(v); } }   // el CSS (escritorio) muestra las gráficas o la ficha con sus hijos según este modo
    } else if (v === 'gral' && cfg.panorama) { panoramaRender();
    } else if (v === 'gral' && cfg.general) { general(); }
    else if (cfg.custom && cfg.custom[v]) { cfg.custom[v](D); carNav(true); }
    if (v === 'gen' || dims[v]) { hero(); serie(); }
    if (cfg.vistaDD && (v === 'gen' || dims[v])) vddFila();
    if (cfg.vistaBarra) vddBarra();
  }
  // cfg.vistaDD: el desplegable de vista es un hijo de la rejilla (.top): columna derecha, fila 1 (la misma de la barra de botones de la izquierda); el panel derecho arranca en la fila 2
  // cfg.vistaBarra: el desplegable va en una fila propia encima de #app (columna derecha), igual en todas las vistas
  function vddBarra() { const a = $('#app'), h = vddHtml(); let b = $('#vddBar'); if (!b) { b = document.createElement('div'); b.id = 'vddBar'; b.className = 'vddbar'; a.before(b); } b.innerHTML = h; dispatchEvent(new Event('av:alinear')); }
  function vddFila() { const t = $('#top'), h = vddHtml(); if (!t || !h) return; t.querySelectorAll(':scope > .vdd').forEach(x => x.remove()); t.insertAdjacentHTML('afterbegin', h); }

  // Vista "General" (cfg.general, opcional; pestaña data-vista="gral"): resumen de los temas.
  //  - Panel izquierdo: una tarjeta con 3 columnas (una por tema): valor del mes (cifra real).
  //  - Misma tarjeta: bajo cada KPI, mini-gráfica de los últimos 5 meses de ese tema, barras + línea de tendencia (serie_12m, escala propia).
  //  - Sin Top: el listado de departamentos vive en la pestaña Dptos (dims.dep.fila).
  // cfg.general = {dim, orden, escalaPropia, titulo, graf, refHero,
  //   card: (x, D) => {nom, big, unit, ref}, serie: (x, max) => {nombre, unidad, dec}}
  // Disposición combo (escritorio): las dos tarjetas del carrusel van una debajo de la otra; en celular siguen siendo carrusel
  // dim.selDer (opcional): en escritorio invierte el sentido de las columnas de .top (la lista/selector pasa a la derecha) y restaura el normal en sus hijos.
  // Es el mismo mecanismo que usa la vista General: no toca tamaños ni posiciones, solo el orden de las columnas. En celular no cambia
  // cfg.estandar (opcional): botones Trayectoria / Top ... en Nacional y disposición estándar de escritorio
  // dims[v].panelNac: true (opcional, junto a trayMes y cfg.nacNav): en escritorio el panel derecho trae General | Por <sección>; General muestra las preguntas de Nacional de la sección y la izquierda su tabla. Abre en la lista. En celular no cambia nada
  // dims[v].trayMes (opcional; no confundir con dim.tray de las vistas con foco) = {mm: d => serie de "Mismo mes por año" (por defecto d.serie_mismo_mes), mes: texto o D => texto, p. ej. el nombre del mes}: en la vista de esa dimensión,
  // dos botones sobre la lista: Trayectoria (Últimos 12 meses + Mismo mes por año, igual que Nacional) y Último mes (ficha del elemento + lista de sus hijos).
  // Solo escritorio: en celular siguen las fichas del carrusel (indicador, hijos y gráficas) y los botones se ocultan.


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

  // ---- Vista Panorama (cfg.panorama, opcional; pestaña data-vista="gral"): misma estructura que Por tema ----
  // Escritorio: panel derecho alto (tendencia de n meses + hallazgo panorama) y dos paneles anchos a la izquierda (cfg.panorama.graficas, una debajo de otra),
  // con los botones de tema (cfg.panorama.btn) sobre ellos. TODO sigue al botón elegido. Celular: una columna (botones, tendencia + hallazgo, gráficas).
  // cfg.panorama = {dim, orden, btn: {codigo: texto}, graficas: [{lbl, titulo, datos, anual, ov, req}], nota: (d, D) => texto}
  //   graficas[i].req (opcional) = clave del JSON que debe existir en el tema (p. ej. 'serie_trim'); si falta, se avisa en lugar de dibujar una gráfica vacía.
  // El hallazgo sale de D.hallazgos (grupo 'panorama', variable = código del tema; vista v4.16+).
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

  // ---- Vista departamental en bloques (dim.tres, opcional) ----
  // dim.tres = {resumen: (x, D) => {kick, ttl, big, unit, cel: [{l, v, u}], src}, graficas: (x, D) => [{lbl, titulo, sub, datos, ov}]}
  // Arriba: resumen del elemento (nombre, cifra grande y cantidades por tema) y, dentro del mismo panel, su lista dim.hijos (p. ej. municipios) con scroll interno.
  // Debajo: una gráfica de barras independiente por cada elemento de graficas() (cada una con su título, su unidad y su propia escala). Selector a la derecha (escritorio).
  // En celular sigue siendo un carrusel de fichas: resumen + lista, y una ficha por gráfica
  const esTres = () => !!(dims[st.vista] && dims[st.vista].tres);
  function tresRender() {
    const v = st.vista, c = dims[v];
    $('#app').innerHTML = `
      <div class="top dp sel-der" id="top">
        <section class="card cl" aria-label="${esc(tit0(c))}">
          ${c.porTema ? '<div class="tabs htabs gtabs fx-tabs" id="dpTemas" role="group" aria-label="Tema"></div>' : ''}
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
    lista(); tresTemas();
  }
  // Selector de tema de la vista (dims[v].porTema): botones sobre las pestañas Trayectoria / mes. Sin listados por tema en el JSON no se muestra
  function tresTemas() {
    const c = dims[st.vista], w = $('#dpTemas'); if (!w) return;
    if (!c.porTema || !((D.dimensiones || {})[c.k] || {}).por_tema) { w.remove(); return; }
    const k = tdepDe(c);
    const ok = temasDep(c);
    w.innerHTML = c.porTema.lista.filter(t => ok.includes(t.c)).map(t => `<button type="button" data-dtema="${t.c}" aria-pressed="${t.c === k}">${esc(t.l)}</button>`).join('');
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
      const k = st.dtab === 'tray' ? 'tray' : 'mes', lm = typeof tb.mes === 'function' ? tb.mes(D, tdepDe(c)) : tb.mes || 'Mes';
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
      <div class="dp-3"${gs.length === 1 ? ' style="grid-template-columns:1fr"' : ''}>${gs.map(g => `<div class="dp-mini"><h3 class="dp-mt"><span class="dp-mn">${esc(g.titulo)}</span>${g.sub ? `<span class="dp-mu">· ${esc(g.sub)}</span>` : ''}</h3><div class="dp-gc"></div></div>`).join('')}</div>
      ${gs.length > 1 ? `<div class="dp-dots" role="group" aria-label="Gráficas">${gs.map((g, i) => `<button type="button" data-dpd="${i}" aria-label="${esc(g.titulo)}" aria-current="${i === 0}"></button>`).join('')}</div>` : ''}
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
      ${!enE && document.documentElement.dataset.pg === 'inflacion' ? `<span class="cifra-mes">${esc(per.etiqueta)}</span>` : ''}
      <div class="vars">${h.filas}</div>${prev}
      <small class="mute src">${h.com ? esc(h.com) + '<br>' : ''}${h.extra ? h.extra + '<br>' : ''}${esc(src)}${cfg.nota ? '<br>' + cfg.nota : ''}</small>`;
    // cfg.estandar (opcional): en Nacional, botones sobre el título: Trayectoria (fila 1) y Top de cada dimensión (fila 2). Siempre hay uno activo; el resto de fichas se oculta
    const modos = !enE && st.vista === 'gen' && cfg.estandar ? [{k: 'graf', lbl: 'Trayectoria'}, ...(cfg.nacNav ? nacDims() : K.filter(hayTop)).map(k => ({k, lbl: 'Top ' + (cfg.nacNav ? nacDef(k).plural : dims[k].topLbl || dims[k].plural)}))] : null;
    if (modos && (nacHist() || !modos.some(m => m.k === st.gm))) st.gm = 'graf';
    const btnGm = m => `<button data-gm="${m.k}" aria-pressed="${st.gm === m.k}">${esc(m.lbl)}</button>`;
    const tabsGm = modos && nacHist() ? '' : modos && cfg.nacSolo && modos.length < 2 ? '' : modos && cfg.nacNav ? nacNavHtml() : modos ? `<div class="gmtabs" role="group" aria-label="Contenido de Nacional"><div class="tabs">${btnGm(modos[0])}</div>${modos.length > 1 ? `<div class="tabs">${modos.slice(1).map(btnGm).join('')}</div>` : ''}</div>` : '';
    $('#hero').innerHTML = `${enE ? `<div class="kick kv"><span class="kk">${esc(c.kick)}</span><span class="kc">${esc(h.ttl)}</span></div>` : ''}${tabsH}${tabsGm}
      <div class="ttl">${esc(h.ttl)}</div>${cuerpo}`;
    if (modos && cfg.nacNav && $('#nbar')) $('#nbar').innerHTML = nacBarraBtns();   // escritorio: Historial + conmutador de dimensión como barra sobre el panel izquierdo (en celular siguen en el hero)
    if (modos && $('#top')) { $('#top').dataset.gm = st.gm; if (cfg.nacNav && !nacHist()) $('#top').dataset.nn = '1'; }   // el CSS (escritorio) acomoda el Top activo en el lugar de las gráficas
    if (modos) document.querySelectorAll('.car > .cs1, .car > .cs2, .car > .ctop').forEach(x => {
      const ver = x.classList.contains('ctop') ? x.dataset.k === st.gm : st.gm === 'graf';
      if (ver) x.style.removeProperty('display'); else x.style.setProperty('display', 'none', 'important');
    });
    $('#hero').dataset.lbl = enE ? c.una : 'Total';
    const hh = $('#heroHijos');
    if (hh && hj) { hh.dataset.lbl = lb; hh.innerHTML = `<div class="ttl">${lb}${nH ? ` (${nH})` : ''}</div>${hijosHtml(s.d, c)}`; }
    const hv = $('#heroVen');
    if (hv && enE && c.ventana) { hv.dataset.lbl = nacTxt(c.ventana.lbl); hv.innerHTML = `${cgtHtml(c, s.d, c.ventana)}${cruceHtml(s.tipo, c.ventana)}`; }
    const hc = $('#heroCruce');
    if (hc && enE && c.cruce) { hc.dataset.lbl = c.cruce.plural; hc.innerHTML = `${cgtHtml(c, s.d, c.cruce)}${cruceHtml(s.tipo)}`; }
    const hg = $('#heroLis');
    if (hg && enE && c.lista) { hg.dataset.lbl = c.lista.plural; hg.innerHTML = `${cgtHtml(c, s.d, c.lista)}${cruceHtml(s.tipo, c.lista)}`; }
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
        if (r.solo) return `<button type="button" class="tr g lrow solo" data-e="${todas.indexOf(x)}" data-v="${v}" title="${esc(c.tip ? c.tip(x) : c.nom(x))}" aria-pressed="${sel === x}">
          <span class="rk">${i + 1}</span><span class="nm"><span class="wrap">${esc(c.nom(x))}</span></span>${r.valTxt ? `<span class="vl"><strong>${r.valTxt}</strong></span>` : ''}</button>`;
        return `<button type="button" class="tr g lrow" data-e="${todas.indexOf(x)}" data-v="${v}" title="${esc(c.tip ? c.tip(x) : c.nom(x))}" aria-pressed="${sel === x}">
          <span class="rk">${i + 1}</span>
          <span class="nm"><span class="wrap">${esc(c.nom(x))}</span><span class="bar"><b class="${cls(r.delta)}" style="width:${100 * (c.val(x) || 0) / mxv}%"></b></span>${r.det ? `<small class="mute">${esc(r.det)}</small>` : ''}</span>
          <span class="vl"><strong>${r.valTxt}</strong><small class="${cls(r.delta)}">${r.sub || ''}</small></span></button>`; }).join('');
    } else
    l.innerHTML = its.map((x, i) => {
      // c.alfa (opcional): intensidad 0..1 absoluta; c.rowCls (opcional): clase extra de la fila (p. ej. para pintarla distinto según la dirección)
      const a = c.alfa ? .08 + .52 * Math.min(1, Math.max(0, c.alfa(x) || 0)) : .08 + .52 * ((c.val(x) || 0) - mn) / ((mx - mn) || 1), vr = c.vr(x), rc = c.rowCls ? c.rowCls(x) : '';
      return `<button class="row${rc ? ' ' + rc : ''}" style="--a:${a.toFixed(2)}" data-e="${todas.indexOf(x)}" data-v="${v}" title="${esc(c.tip ? c.tip(x) : c.nom(x))}" aria-pressed="${sel === x}">
        <span class="rk">${i + 1}</span>
        <span class="nm"><span>${esc(c.nom(x))}</span>${subx(c, x)}</span>
        <span class="vl"><strong>${c.valTxt(x)}</strong>${c.listaSimple ? '' : `<small class="${c.vsub ? '' : vcl(vr, G)}">${c.vsub ? c.vsub(x) : vr == null ? (typeof G.nulo === 'function' ? G.nulo(x) : G.nulo || '') : sg(vr, G.vd) + G.vs}</small>`}</span></button>`;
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
  // cfg.nacNav.soloHistorial (opcional): Nacional queda solo con el Historial (las dos gráficas + la tarjeta del indicador): sin la barra Historial | Ciudades | Divisiones ..., sin los botones del hero y sin las tablas por sección
  // (esas viven en el botón General de cada sección, con dims[v].panelNac). Vale para escritorio y celular
  const nacHist = () => !!(cfg.nacNav && cfg.nacNav.soloHistorial);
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
  // Panel derecho General (dims[v].panelNac): las preguntas de Nacional de la sección v; solo la elegida está activa mientras la izquierda muestra su tabla (st.dm === 'nac')
  const panelPreg = v => { const M = nacMet(v), on = st.dm === 'nac'; return nacMets(v).map(m => `<button type="button" data-pn="${esc(m.k)}" aria-pressed="${on && m.k === M.k}">${esc(nacTxt(m.lbl))}</button>`).join(''); };
  function nacPanelPaint(v) { const el = $('#heroNac'); if (el) { el.innerHTML = `<h3 class="cgt">${esc(nacDef(v).plural)} · ${esc(nacTxt(nacMet(v).lbl))}</h3>` + nacTablaHtml(v); nacFiltra(); } }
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
  // Título de la tarjeta del cruce (p. ej. "Divisiones · Armenia"). Con dims[v].ventanaSub lleva al frente dos botones: [<Mes>] (cruce) | [Últimos N meses] (ventana)
  function cgtHtml(c, d, X) {
    const sub = c.ventanaSub && c.ventana && c.cruce && c.trayMes && X !== c.lista;
    const bs = sub ? `<span class="cgt-btns" role="group" aria-label="Periodo"><button type="button" data-dm="cruce" aria-pressed="${st.dm === 'cruce'}">${esc(typeof c.trayMes.mes === 'function' ? c.trayMes.mes(D) : c.trayMes.mes || 'Último mes')}</button><button type="button" data-dm="ven" aria-pressed="${st.dm === 'ven'}">${esc(nacTxt(c.ventana.lblCorto || c.ventana.lbl))}</button></span>` : '';
    return `<h3 class="cgt${sub ? ' cgt-sub' : ''}"><span class="cgt-tx">${esc(X.plural)} · ${esc(c.nom(d))}</span>${bs}</h3>`;
  }
  // aria-pressed de los botones data-dm; un botón con data-dmg="a,b" queda activo en cualquiera de esos modos
  const dmPress = () => document.querySelectorAll('button[data-dm]').forEach(x => x.setAttribute('aria-pressed', x.dataset.dmg ? x.dataset.dmg.split(',').includes(st.dm) : x.dataset.dm === st.dm));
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
    if (!cfg.vistaDD && !cfg.vistaBarra) return '';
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
    if (b.dataset.dtema != null) { const v = st.vista; st.tdep = b.dataset.dtema; const p = ord(v)[0]; st.sel[v] = p ? entSerie(v, p) : null; render(); return; }   // tema de Dptos (dims[v].porTema)
    if (b.dataset.fvt != null) { st.fxv = b.dataset.fvt; focoPaint(); return; }   // pestañas del panel superior
    if (b.dataset.ftab != null) { st.fxt = +b.dataset.ftab; focoTray(); return; }   // pestañas de la trayectoria temporal (vista con foco)
    if (b.dataset.ctab != null) { st.ctab = b.dataset.ctab; comboPaint(); return; }   // pestañas de la tarjeta superior (combo)
    if (b.dataset.vista) { if (b.dataset.vista === st.vista) return; st.vista = b.dataset.vista; st.htab = 'ent'; st.ctab = 'serie'; st.fxt = 0; st.fxv = '12m'; st.dtab = 'mes'; st.dm = 'tray'; st.cl = 'lista'; render(); $('#app').scrollTo({top: 0}); return; }
    if (b.dataset.cl != null) {   // General | Por <sección> en el panel derecho (dims[v].panelNac)
      const nuevo = b.dataset.cl === 'menu' ? 'menu' : 'lista'; if (nuevo === (st.cl === 'menu' ? 'menu' : 'lista')) return;
      st.cl = nuevo; const t = $('#top'); if (t) t.dataset.cl = st.cl;
      if (nuevo === 'menu') {   // General: se oculta la barra de la izquierda y carga la primera pregunta (¿Cómo quedaron en <mes>?) con la tabla de Nacional de la sección
        const m = nacMets(st.vista)[0]; if (m) { st.nm = m.k; st.dm = 'nac'; if (t) t.dataset.dm = 'nac'; nacPanelPaint(st.vista); }
      } else if (st.dm === 'nac') { st.dm = 'tray'; if (t) t.dataset.dm = 'tray'; }   // Por <sección>: reaparece la barra y la izquierda vuelve a Trayectoria
      dmPress();
      document.querySelectorAll('button[data-cl]').forEach(x => x.setAttribute('aria-pressed', x.dataset.cl === st.cl));
      document.querySelectorAll('.cl .pn button').forEach(x => x.setAttribute('aria-pressed', st.dm === 'nac' && x.dataset.pn === st.nm));
      return; }
    if (b.dataset.pn != null) {   // pregunta del menú General (dims[v].panelNac): la izquierda muestra la tabla de Nacional de la sección con esa medida
      st.nm = b.dataset.pn; st.dm = 'nac'; const t = $('#top'); if (t) t.dataset.dm = 'nac';
      document.querySelectorAll('button[data-dm]').forEach(x => x.setAttribute('aria-pressed', 'false'));
      document.querySelectorAll('.cl .pn button').forEach(x => x.setAttribute('aria-pressed', x.dataset.pn === st.nm));
      nacPanelPaint(st.vista); return; }
    if (b.dataset.dm != null) {   // Trayectoria / Último mes procesado (vistas por dimensión con dims[v].trayMes)
      if (b.dataset.dmg && b.dataset.dmg.split(',').includes(st.dm)) return;   // el botón de la barra que agrupa cruce + ventana: si ya estás en alguno de los dos, no hace nada
      st.dm = b.dataset.dm; const t = $('#top'); if (t) t.dataset.dm = st.dm;
      document.querySelectorAll('.cl .pn button').forEach(x => x.setAttribute('aria-pressed', 'false'));
      dmPress(); return; }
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
      if (st.dm === 'nac' && st.vista === v) { st.dm = 'tray'; st.cl = 'lista'; st._sc = true; const t = $('#top'); if (t) { t.dataset.dm = 'tray'; t.dataset.cl = 'lista'; }   // elegir un ítem de la tabla de Nacional: reaparece la barra, el panel derecho pasa a la lista (con el ítem resaltado) y la izquierda vuelve a las gráficas
        document.querySelectorAll('button[data-dm]').forEach(x => x.setAttribute('aria-pressed', x.dataset.dm === 'tray')); document.querySelectorAll('button[data-cl]').forEach(x => x.setAttribute('aria-pressed', x.dataset.cl === 'lista')); document.querySelectorAll('.cl .pn button').forEach(x => x.setAttribute('aria-pressed', 'false')); }
      st.sel[v] = entSerie(v, items(v)[b.dataset.e]); st.htab = 'ent'; st.ctab = 'serie';
      if (st.vista !== v) { st.vista = v; st.dm = 'tray'; st.cl = 'lista'; render(); $('#app').scrollTo({top: 0}); return; }
    } else return;
    marcar(); hero(); serie();
    if (st._sc) { st._sc = false; const r = $('#lista [aria-pressed=true]'); if (r && r.scrollIntoView) r.scrollIntoView({block: 'nearest'}); }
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
return {init, esc, fmt, sg, cls, flecha, nm, vp, carNav};
})();

const PAGINAS = {};

/* ===================== PÁGINA: economia ===================== */
PAGINAS.economia = function () {
/* ===================== 2. CONFIGURACIÓN ===================== */
const {fmt, sg, cls, flecha, nm, vp, esc} = AV;
const SEC = {primarias: 'Primarias', secundarias: 'Secundarias', terciarias: 'Terciarias'};
const secTxt = s => SEC[s] || s;

// Fila del índice ISE dentro del panel del indicador
const idx = v => v == null ? '' : `<div><span class="mute">Índice ISE</span><b>${fmt(v)}</b></div>`;
// Filas del panel de un sector o una actividad
const filasEnt = x => idx(x.indice) + vp('Vs. hace un año', x.var_anual_pp, sg(x.var_anual_pp))
  + (x.brecha_vs_total != null ? vp('Frente al total', x.brecha_vs_total, sg(x.brecha_vs_total)) : '');

// Gráfica propia de Economía (el motor la usa vía cfg.graf).
// campo = 'indice' grafica el nivel del índice ISE; 'var' grafica el crecimiento anual (%) y pinta cada punto por su signo; por defecto la tasa anual ('valor', %)
function grafica(d, mm, campo = 'valor') {
  if (d.length < 2) return '<p class="mute">Sin datos suficientes.</p>';
  const ix = campo === 'indice' && d.every(p => p.indice != null);   // si el JSON aún no trae 'indice', vuelve a la tasa anual
  const vr = campo === 'var' && !mm;
  const val = p => ix ? p.indice : p.valor;
  const hace = p => ix ? p.indice_hace_12 : p.valor_hace_12;
  const dif = p => ix ? (p.indice_hace_12 == null ? null : p.indice - p.indice_hace_12) : p.var_anual_pp;
  const u = ix ? '' : ' %', ud = ix ? 'pts' : 'pp';
  const W = 520, H = 190, L = mm ? 40 : 24, R = mm ? 40 : 24, T = 30, B = mm ? 58 : 34, paso = d.length > 13 ? Math.ceil(d.length / 8) : 1;
  const vs = d.map(val), mn = Math.min(...vs), mx = Math.max(...vs), pad = (mx - mn || 1) * .25;
  const x = i => L + i * (W - L - R) / (d.length - 1), y = v => T + (H - T - B) * (1 - (v - (mn - pad)) / (mx - mn + 2 * pad));
  const col = n => n > 0.004 ? 'var(--up-l)' : n < -0.004 ? 'var(--dn-l)' : 'var(--ink)';
  const colT = n => n > 0.004 ? 'var(--up-t)' : n < -0.004 ? 'var(--dn-t)' : 'var(--ink)';
  let seg = '', pts = '', lab = '';
  // 12 meses: si cada punto trae var_anual_pp (cambio vs. el mismo mes del año anterior), la línea va neutra y el color lo ponen los puntos
  const yoy = !mm && d.some(p => dif(p) != null);
  const zl = (mn - pad < 0 && mx + pad > 0) ? `<line x1="${L}" y1="${y(0)}" x2="${W - R}" y2="${y(0)}" stroke="#b8c6cd" stroke-width="1.5" stroke-dasharray="5 5"/><text x="${L}" y="${y(0) - 5}" font-size="12">0</text>` : '';
  d.forEach((p, i) => {
    if (i) seg += `<line x1="${x(i - 1)}" y1="${y(val(d[i - 1]))}" x2="${x(i)}" y2="${y(val(p))}" stroke="${yoy ? '#aebfc8' : val(p) > val(d[i - 1]) ? 'var(--up-l)' : 'var(--dn-l)'}" stroke-width="${yoy ? 3 : 3.5}" stroke-linecap="round"/>`;
    const ult = i === d.length - 1;
    const cp = (mm || vr) && p.valor != null ? col(p.valor) : yoy && dif(p) != null ? col(dif(p)) : null;
    const tip = yoy && hace(p) != null ? `<title>${esc(p.mes)} ${p.anio}: ${fmt(val(p))}${u} · hace un año: ${fmt(hace(p))}${u} (${sg(dif(p))} ${ud})</title>` : '';
    pts += `<circle cx="${x(i)}" cy="${y(val(p))}" r="${ult ? 7 : 4.5}" fill="${ult ? '#fff' : cp || 'var(--ink)'}" stroke="${ult ? cp || 'var(--acc)' : 'none'}" stroke-width="3.5">${tip}</circle>`;
    if (mm || vr || i === 0 || ult || val(p) === mx || val(p) === mn) {
      const bajo = vr && !ult && val(p) <= Math.min(i ? val(d[i - 1]) : Infinity, i < d.length - 1 ? val(d[i + 1]) : Infinity);   // mínimo local: la cifra va debajo del punto
      lab += `<text class="v" x="${x(i)}" y="${y(val(p)) + (bajo ? 22 : -12)}" text-anchor="${i === 0 ? 'start' : ult ? 'end' : 'middle'}"${vr ? ` style="fill:${colT(val(p))};font-size:14px"` : ''}>${fmt(val(p))}</text>`;
    }
    if ((d.length - 1 - i) % paso === 0) lab += `<text x="${x(i)}" y="${mm ? H - 30 : H - 8}" text-anchor="middle">${mm ? p.anio : esc(p.mes)}</text>`;
    if (mm && p.valor != null) lab += `<text class="v" x="${x(i)}" y="${H - 9}" text-anchor="middle" style="fill:${colT(p.valor)};font-size:15px">${sg(p.valor)} %</text>`;
  });
  const svg = `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Serie de ${mm ? 'años' : 'meses'}">${zl}${seg}${pts}${lab}</svg>`;
  const nota = t => `<p class="ref" style="margin:2px 0 0;font-size:13px">${t}</p>`;
  if (mm && d.some(p => p.valor != null)) return `<div class="gf">${svg}${nota('Cifra sobre cada punto: índice ISE · debajo del año: variación anual (frente al mismo mes del año anterior)')}</div>`;
  if (vr) return `<div class="gf">${svg}${nota('<span class="up">●</span> crecimiento anual positivo &nbsp; <span class="dn">●</span> negativo &nbsp; (cifras en %)')}</div>`;
  return yoy ? `<div class="gf">${svg}${nota('<span class="up">●</span> por encima del mismo mes del año anterior &nbsp; <span class="dn">●</span> por debajo')}</div>` : svg;
}

AV.init({
  estandar: true, vistaBarra: true,   // botones Trayectoria | Top ... en Total y disposición estándar de escritorio (como inflación)
  ind: 'economia', title: 'Economía', docTitle: 'Economía', nacTitle: 'Total economía',
  deltaMes: D => D.hero.cambio_mes_pp,
  g: {dec: 2, unit: ' %', vf: 'var_anual_pp', vs: ' pp', calcMM: false},
  prevTitle: 'Crecimiento anual de meses anteriores · vs. hace un año',
  nota: 'Variaciones en pp = puntos porcentuales',
  esNac: x => /(^|_)nac(ional)?($|_)/i.test(x.tipo || '') || /^\s*(desempleo|inflaci[oó]n|costo de vida)\s+nacional\b/i.test(x.titulo || '') || /^\s*crecimiento de la econom[ií]a/i.test(x.titulo || ''),
  esVarMes: x => /(variacion|var)_(del_)?(mes|mensual)|^mensual$/i.test(x.tipo || '') || /^\s*variaci[oó]n\s+(del\s+)?mes\b/i.test(x.titulo || ''),
  nac: D => { const h = D.hero; return {ttl: 'Crecimiento de la economía', big: fmt(h.crecimiento_anual), unit: '%', bigCls: cls(h.crecimiento_anual), com: h.comentario_popular,
    filas: idx(h.indice) + (h.cambio_mes_pp != null ? vp('Vs. mes anterior', h.cambio_mes_pp, sg(h.cambio_mes_pp)) : '')}; },
  graf: (d, mm, ctx) => ctx === 'nac' ? grafica(d, mm, mm ? 'indice' : 'var') : grafica(d, mm),
  dims: {
    sec: {
      k: 'sectores', una: 'Sector', plural: 'Sectores', ning: 'Ningún sector', titulo: 'Por sector', medida: 'Crecimiento anual', kick: 'Crecimiento por sector',
      ref: D => ((D.dimensiones.sectores || {}).referencias || []).map(r => `${esc(r.nombre)}: ${fmt(r.var_anual)} %`).join(' · '),
      nom: x => nm(x.sector), val: x => x.var_anual, valTxt: x => fmt(x.var_anual) + ' %', vr: x => x.var_anual_pp,
      ord: (a, b) => a.puesto_anual - b.puesto_anual, serie: x => x.serie_12m, topSub: x => `hoy ${fmt(x.var_anual)} %`, top: true,
      topTxt: {up: 'aceleraron', dn: 'se desaceleraron', upS: 'aceleró', dnS: 'se desaceleró'},
      hero: x => ({ttl: nm(x.sector), big: fmt(x.var_anual), unit: '%', bigCls: cls(x.var_anual), com: x.comentario_popular, filas: filasEnt(x)}),
      // Las actividades del sector van en la pestaña "Actividades" del panel (ficha propia en celular)
      hijos: {label: 'Actividades', nota: 'Crecimiento anual de cada actividad; debajo, cambio frente a hace un año en pp (puntos porcentuales).',
        get: x => { const gs = [...(x.actividades || [])].sort((a, b) => b.var_anual - a.var_anual), mx = Math.max(...gs.map(g => Math.abs(g.var_anual)), .01);
          return gs.map(g => ({nombre: g.actividad, valTxt: fmt(g.var_anual) + ' %', val: g.var_anual, bar: g.var_anual, delta: g.var_anual_pp, sub: `${flecha(g.var_anual_pp)} ${sg(g.var_anual_pp)} pp`, w: 100 * Math.abs(g.var_anual) / mx})); }}
    },
    act: {
      k: 'actividades', una: 'Actividad', plural: 'Actividades', ning: 'Ninguna actividad', titulo: 'Por actividad', medida: 'Crecimiento anual', kick: 'Crecimiento por actividad',
      ref: D => ((D.dimensiones.actividades || {}).referencias || []).map(r => `${esc(r.nombre)}: ${fmt(r.var_anual)} %`).join(' · '),
      nom: x => x.actividad, sub: x => secTxt(x.sector), val: x => x.var_anual, valTxt: x => fmt(x.var_anual) + ' %', vr: x => x.var_anual_pp,
      ord: (a, b) => a.puesto_anual - b.puesto_anual, serie: x => x.serie_12m, topSub: x => `hoy ${fmt(x.var_anual)} %`, top: true,
      topTxt: {up: 'aceleraron', dn: 'se desaceleraron', upS: 'aceleró', dnS: 'se desaceleró'},
      hero: x => ({ttl: x.actividad, big: fmt(x.var_anual), unit: '%', bigCls: cls(x.var_anual), com: x.comentario_popular, extra: `Sector: ${esc(secTxt(x.sector))}`, filas: filasEnt(x)})
    }
  }
});

};

/* ===================== PÁGINA: inflacion ===================== */
PAGINAS.inflacion = function () {
/* ===================== 2. CONFIGURACIÓN ===================== */
const {fmt, sg, cls, flecha, nm, vp, esc} = AV;
const pp = v => vp('', v, '').replace('<span class="mute"></span>', '');

// ---- Nacional: tablas compactas de 3 columnas (Divisiones y Ciudades) según la medida elegida en el menú ----
// El signo y el "igual" salen del valor redondeado a 2 decimales: lo que se lee (0,00) coincide con la marca (■), sin "−0,00".
const r2 = v => v == null ? null : Math.round(v * 100) / 100;
const NA = '<span class="mute">—</span>';
const celPP = (v, u = '') => { const r = r2(v); return r == null ? NA : `<span class="${cls(r)}">${flecha(r)} ${sg(r)}${u}</span>`; };
const sub = t => `<small class="mute">${t}</small>`;
// Nombres largos de subclases (hay descripciones de más de 200 caracteres): se acortan en tablas y listas; el nombre completo queda en la ficha
const corto = (t, n = 72) => { t = String(t || ''); return t.length <= n ? t : t.slice(0, n).replace(/\s+\S*$/, '').replace(/[\s,;:(.\-–]+$/, '') + '…'; };
const MESES = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
const abrev = m => m.slice(0, 3);   // Septiembre -> Sep
const mesAct = D => { const p = D.periodo || {}; return p.mes_num ? MESES[p.mes_num - 1] : String(p.mes_nombre || p.etiqueta || 'Último mes').trim().split(/\s+/)[0]; };
const mesPrev = D => { const p = D.periodo || {}; return p.mes_num ? MESES[(p.mes_num + 10) % 12] : 'Mes anterior'; };
const vent = a => (a && a.ventana_meses) || 4;
const ampAny = D => ((D.dimensiones.grupos || D.dimensiones.divisiones || {}).amplitud) || {};   // la ventana y el cambio nacional son los mismos en todas las dimensiones
const brecha = x => x.brecha_vs_total != null ? x.brecha_vs_total : x.brecha_vs_nacional;   // divisiones | ciudades
const vb = (n, s, p) => n === 1 ? s : p;                                                      // concordancia: 1 sube / 2 suben
const celTasa = x => `<strong>${fmt(x.var_anual)} %</strong>` + sub(`mes ${fmt(x.var_mensual)} %`);
const tasaNac = D => `<strong>${fmt(D.hero.tasa_inflacion)} %</strong>` + sub(`mes ${fmt(D.hero.variacion_mensual)} %`);

// Filas del cruce "últimos N meses": de mayor a menor cambio; los que no tienen dato (falta el mes T-N) van al final con "—"
const celdasVentana = rows => rows.sort((a, b) => a.cv == null || b.cv == null ? (a.cv == null) - (b.cv == null) : b.cv - a.cv)
  .map(r => ({nombre: r.nombre, abre: r.abre, cel: celPP(r.cv, ' pp')}));

// Nacional: [Historial] · [Ciudades | Divisiones | Grupos | Subclases] · desplegable con las 4 preguntas; la tabla de la medida elegida va a la izquierda
const nacNav = {
  historial: 'Historial',
  soloHistorial: true,   // Nacional queda solo con el Historial: las tablas por sección viven en el botón General de cada sección
  dims: ['ciu', 'div', 'gru', 'sub'],   // el conmutador de Nacional alterna Ciudades · Divisiones · Grupos · Subclases; cada fila abre la ficha en su pestaña
  nota: 'Toca una fila para ver el detalle. pp = puntos porcentuales.',
  metricas: [
    {k: 'inf', lbl: D => `¿Cómo quedaron en ${mesAct(D)}?`, h3: 'Inflación anual',
      ord: (a, b, c) => c.ord(a, b),                                   // por puesto (var_anual de mayor a menor)
      puesto: x => x.puesto_anual != null ? x.puesto_anual : x.puesto_tasa,
      cel: x => `<strong>${fmt(x.var_anual)} %</strong>` + sub(`mes ${fmt(x.var_mensual)} %`),
      nac: D => tasaNac(D),
      pie: (D, {a, plural}) => a.n_mens ? `${a.n_mens_sobre} de ${a.n_mens} ${plural} ${vb(a.n_mens_sobre, 'supera', 'superan')} la variación mensual nacional (${fmt(D.hero.variacion_mensual)} %).` : ''},
    {k: 'mes', lbl: D => `¿Cuánto subieron de ${abrev(mesPrev(D))} a ${abrev(mesAct(D))}?`, h3: 'Cambio del mes',
      val: x => x.cambio_mes_pp,
      cel: x => celPP(x.cambio_mes_pp, ' pp') + sub(`anual ${fmt(x.var_anual)} %`),
      nac: D => celPP(D.hero.cambio_mes_pp, ' pp') + sub(`anual ${fmt(D.hero.tasa_inflacion)} %`),
      pie: (D, {a, plural}) => a.n_cmp ? `${a.n_sube} de ${a.n_cmp} ${plural} ${vb(a.n_sube, 'sube', 'suben')} su tasa anual frente al mes anterior y ${a.n_baja} ${vb(a.n_baja, 'baja', 'bajan')} (cambios de ${fmt(a.banda_pp)} pp o más).` : ''},
    {k: 'ven', lbl: D => `¿Cuánto subieron en los últimos ${vent(ampAny(D))} meses?`, h3: (D, a) => `Cambio (${vent(a)} meses)`,
      val: x => x.cambio_ventana_pp,
      cel: x => celPP(x.cambio_ventana_pp, ' pp'),
      nac: D => celPP(ampAny(D).nac_cambio_ventana_pp, ' pp'),
      pie: (D, {its, plural}) => { const n = its.filter(x => x.a_contrapelo).length; return n ? `${n} ${plural} ${vb(n, 'va', 'van')} a contrapelo del total nacional en este período.` : ''; }},
    {k: 'nac', lbl: 'Brecha frente al promedio nacional', h3: 'Vs. nacional',
      val: x => brecha(x),
      cel: x => celPP(brecha(x), ' pp') + sub(`anual ${fmt(x.var_anual)} %`),
      pie: (D, {a, plural}) => a.n_brecha ? `${a.n_anual_sobre} de ${a.n_brecha} ${plural} ${vb(a.n_anual_sobre, 'está', 'están')} por encima de la tasa anual nacional (${fmt(D.hero.tasa_inflacion)} %).` : ''},
    // Solo en Subclases (dims): cuánto aporta cada una, en puntos porcentuales, a la inflación anual (las contribuciones suman la tasa nacional, salvo redondeo)
    {k: 'con', dims: ['sub'], lbl: '¿Cuánto aporta cada una a la inflación?', h3: 'Aporte (pp)',
      val: x => x.contrib_anual_pp,
      puesto: x => x.puesto_contribucion,
      cel: x => celPP(x.contrib_anual_pp, ' pp') + sub(`anual ${fmt(x.var_anual)} %`),
      nac: D => `<strong>${fmt(D.hero.tasa_inflacion)} %</strong>` + sub('suma de las subclases'),
      pie: (D, {its}) => { const t = its.filter(x => x.contrib_anual_pp != null).sort((p, q) => q.contrib_anual_pp - p.contrib_anual_pp).slice(0, 10);
        return t.length < 10 ? '' : `Las 10 subclases que más aportan suman ${fmt(t.reduce((s, x) => s + x.contrib_anual_pp, 0))} pp de los ${fmt(D.hero.tasa_inflacion)} % de la inflación anual.`; }}
  ]
};

AV.init({
  ind: 'inflacion', title: 'Costo de Vida', docTitle: 'Inflación', nacTitle: 'Nacional',
  deltaMes: D => D.hero.cambio_mes_pp,
  g: {dec: 2, unit: ' %', vf: 'var_anual_pp', vs: ' pp', calcMM: true,
    por: {nac: {alto: 190}, div: {alto: 190}, ciu: {alto: 190}, gru: {alto: 190}, sub: {alto: 190}}},   // gráficas de Nacional más bajas (mismo alto que en celular), como en Por tema
  // Nacional: panel derecho con [Historial] · [Ciudades | Divisiones | Grupos | Subclases] · desplegable de las preguntas; a la izquierda, las gráficas (Historial) o la tabla compacta de la medida. Ciudades, Divisiones, Grupos y Subclases: listado simple
  estandar: true,   // sin vistaDD: las pestañas quedan abiertas en la barra bajo el header (ver shell.css)
  nacNav,
  nota: 'Variaciones en pp = puntos porcentuales',
  esNac: x => /(^|_)nac(ional)?($|_)/i.test(x.tipo || '') || /^\s*(inflaci[oó]n|costo de vida)\s+nacional\b/i.test(x.titulo || ''),
  esVarMes: x => /(variacion|var)_(del_)?(mes|mensual)|^mensual$/i.test(x.tipo || '') || /^\s*variaci[oó]n\s+(del\s+)?mes\b/i.test(x.titulo || ''),
  nac: D => { const h = D.hero; return {
    ttl: 'Inflación nacional', big: fmt(h.tasa_inflacion), unit: '%', com: h.comentario_popular,
    filas: ''}; },   // sin sub-métricas: el panel derecho queda con la cifra nacional y la lista de componentes
  dims: {
    div: {
      panelNac: true, k: 'divisiones', una: 'División', plural: 'Divisiones', ning: 'Ninguna división', titulo: 'Por división', medida: 'Inflación anual', kick: 'Inflación por división de gasto',
      ref: D => `Total nacional: ${fmt(D.hero.tasa_inflacion)} %`,
      nom: x => nm(x.division), val: x => x.var_anual, valTxt: x => fmt(x.var_anual) + ' %', vr: x => x.var_anual_pp,
      ord: (a, b) => a.puesto_anual - b.puesto_anual, serie: x => x.serie_12m, topSub: x => `hoy ${fmt(x.var_anual)} %`,
      hero: x => ({ttl: nm(x.division), big: fmt(x.var_anual), unit: '%', com: x.comentario_popular,
        filas: `<div><span class="mute">Variación del mes</span><b>${fmt(x.var_mensual)} %</b></div>`
          + vp('Vs. mes anterior', x.cambio_mes_pp, sg(x.cambio_mes_pp)) + vp('Vs. hace un año', x.var_anual_pp, sg(x.var_anual_pp))
          + vp('Frente al total nacional', x.brecha_vs_total, sg(x.brecha_vs_total))}),
      // Botones sobre la lista: Trayectoria (Últimos 12 meses + Mismo mes por año) y el mes (ficha + lista)
      trayMes: {lbl: 'Historial', sinMes: true, mm: d => d.serie_mismo_mes, mes: D => { const p = D.periodo || {}, t = String(p.mes_nombre || p.etiqueta || '').trim().split(/\s+/)[0]; return t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : 'Último mes'; }},
      // Botón "Ciudades · últimos 4 meses": cuánto subió la división elegida en cada ciudad en la ventana (divisiones[].ciudades[].cambio_ventana_pp)
      ventanaSub: true,   // "Ciudades" en la barra; dentro de la tarjeta, al frente del título: [<Mes>] | [Últimos N meses]
      ventana: {lbl: D => `Ciudades · últimos ${vent(ampAny(D))} meses`, lblCorto: D => `Últimos ${vent(ampAny(D))} meses`, plural: 'Ciudades', una: 'Ciudad', h3: D => `Cambio (${vent(ampAny(D))} meses)`,
        nota: 'Cambio de la inflación anual de la división en cada ciudad, en pp. Toca una fila para ver la ciudad.',
        get: (d, D) => celdasVentana((d.ciudades || []).map(c => ({nombre: c.ciudad, cv: c.cambio_ventana_pp, abre: {v: 'ciu', e: ((D.dimensiones.ciudades || {}).items || []).findIndex(x => x.ciudad === c.ciudad)}}))),
        ref: d => ({nom: 'Total nacional', cel: celPP(d.cambio_ventana_pp, ' pp')})},
      // dims[v].lista (barra de botones, data-dm="lis"): lista de los elementos hijos del elegido con su inflación anual y la variación del mes. Aquí: los grupos de la división elegida con su inflación anual y la variación del mes; cada fila abre la ficha del grupo
      lista: {lbl: 'Grupos', plural: 'Grupos', una: 'Grupo', h3: 'Inflación anual',
        nota: 'Inflación anual de cada grupo de la división; debajo, la variación del mes. Toca una fila para ver el grupo.',
        get: (d, D) => { const its = (D.dimensiones.grupos || {}).items || [];
          return [...(d.grupos || [])].sort((a, b) => b.var_anual - a.var_anual).map(g => ({nombre: nm(g.grupo),
            cel: `<strong>${fmt(g.var_anual)} %</strong>` + sub(g.var_mensual != null ? `mes ${fmt(g.var_mensual)} %` : `${flecha(g.var_anual_pp)} ${sg(g.var_anual_pp)} pp`),
            abre: {v: 'gru', e: its.findIndex(x => (g.codigo != null && x.codigo === g.codigo) || (nm(x.grupo) === nm(g.grupo) && x.division_codigo === d.codigo))}})); },
        ref: d => ({nom: 'Total ' + nm(d.division), cel: celTasa(d)})},
      // Botón "Ciudades": la inflación de la división elegida en cada ciudad (divisiones[].ciudades); cada fila abre la ficha de esa ciudad
      cruce: {lbl: 'Ciudades', plural: 'Ciudades', una: 'Ciudad', h3: 'Inflación anual',
        nota: 'Inflación anual de la división en cada ciudad; debajo, la variación del mes. Toca una fila para ver la ciudad.',
        get: (d, D) => (d.ciudades || []).map(c => ({nombre: c.ciudad, cel: celTasa(c), abre: {v: 'ciu', e: ((D.dimensiones.ciudades || {}).items || []).findIndex(x => x.ciudad === c.ciudad)}})),
        ref: d => ({nom: 'Total nacional', cel: celTasa(d)})},
      hijos: {label: 'Grupos', nota: 'Variación anual de cada grupo; debajo, cambio frente a hace un año en pp (puntos porcentuales).',
        get: x => { const gs = [...(x.grupos || [])].sort((a, b) => b.var_anual - a.var_anual), mx = Math.max(...gs.map(g => Math.abs(g.var_anual)), .01);
          return gs.map(g => ({nombre: nm(g.grupo), valTxt: fmt(g.var_anual) + ' %', delta: g.var_anual_pp, sub: `${flecha(g.var_anual_pp)} ${sg(g.var_anual_pp)} pp`, w: 100 * Math.abs(g.var_anual) / mx})); }}
    },
    ciu: {
      listaSimple: true, panelNac: true, k: 'ciudades', una: 'Ciudad', plural: 'Ciudades', ning: 'Ninguna ciudad', titulo: 'Por ciudad', medida: 'Inflación anual', kick: 'Inflación por ciudad',
      ref: D => { const r = ((D.dimensiones.ciudades || {}).referencias || []).filter(r => /nacional/i.test(r.nombre)); return r.map(r => `${esc(r.nombre)}: ${fmt(r.var_anual)} %`).join(' · '); },
      nom: x => x.ciudad, val: x => x.var_anual, valTxt: x => fmt(x.var_anual) + ' %', vr: x => x.var_anual_pp,
      ord: (a, b) => a.puesto_tasa - b.puesto_tasa, serie: x => x.serie_12m, topSub: x => `hoy ${fmt(x.var_anual)} %`,
      hero: x => ({ttl: x.ciudad, big: fmt(x.var_anual), unit: '%', com: x.comentario_popular,
        filas: `<div><span class="mute">Variación del mes</span><b>${fmt(x.var_mensual)} %</b></div>`
          + vp('Vs. mes anterior', x.cambio_mes_pp, sg(x.cambio_mes_pp)) + vp('Vs. hace un año', x.var_anual_pp, sg(x.var_anual_pp))
          + vp('Frente al total nacional', x.brecha_vs_nacional, sg(x.brecha_vs_nacional))}),
      // Botones sobre la lista: Trayectoria (Últimos 12 meses + Mismo mes por año) y el mes (ficha + lista)
      trayMes: {lbl: 'Historial', sinMes: true, mm: d => d.serie_mismo_mes, mes: D => { const p = D.periodo || {}, t = String(p.mes_nombre || p.etiqueta || '').trim().split(/\s+/)[0]; return t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : 'Último mes'; }},
      // Botón "Divisiones · últimos 4 meses": cuánto subió cada división en la ciudad elegida en la ventana (ciudades[].divisiones[].cambio_ventana_pp)
      ventanaSub: true,   // "Divisiones" en la barra; dentro de la tarjeta, al frente del título: [<Mes>] | [Últimos N meses]
      ventana: {lbl: D => `Divisiones · últimos ${vent(ampAny(D))} meses`, lblCorto: D => `Últimos ${vent(ampAny(D))} meses`, plural: 'Divisiones', una: 'División', h3: D => `Cambio (${vent(ampAny(D))} meses)`,
        nota: 'Cambio de la inflación anual de cada división en la ciudad, en pp. Toca una fila para ver la división.',
        get: (c, D) => celdasVentana((c.divisiones || []).map(x => ({nombre: nm(x.division), cv: x.cambio_ventana_pp, abre: {v: 'div', e: ((D.dimensiones.divisiones || {}).items || []).findIndex(d => d.codigo === x.codigo)}}))),
        ref: c => ({nom: 'Total ' + c.ciudad, cel: celPP(c.cambio_ventana_pp, ' pp')})},
      // Botón "Divisiones": la inflación de cada división en la ciudad elegida (ciudades[].divisiones); cada fila abre la ficha de esa división (si el nombre cruzó con la tabla de divisiones)
      cruce: {lbl: 'Divisiones', plural: 'Divisiones', una: 'División', h3: 'Inflación anual',
        nota: 'Inflación anual de cada división en la ciudad; debajo, la variación del mes. Toca una fila para ver la división.',
        get: (c, D) => (c.divisiones || []).map(x => ({nombre: nm(x.division), cel: celTasa(x), abre: {v: 'div', e: ((D.dimensiones.divisiones || {}).items || []).findIndex(d => d.codigo === x.codigo)}})),
        ref: c => ({nom: 'Total ' + c.ciudad, cel: celTasa(c)})},
      // Dato que ya venía en el JSON y no se mostraba: la inflación de cada división dentro de la ciudad
      hijos: {label: 'Divisiones', nota: 'Inflación anual de cada división de gasto en la ciudad; debajo, la variación del mes.',
        get: x => { const ds = [...(x.divisiones || [])].sort((a, b) => b.var_anual - a.var_anual), mx = Math.max(...ds.map(g => Math.abs(g.var_anual)), .01);
          return ds.map(g => ({nombre: nm(g.division), valTxt: fmt(g.var_anual) + ' %', sub: `mes ${fmt(g.var_mensual)} %`, w: 100 * Math.abs(g.var_anual) / mx})); }}
    },
    gru: {
      panelNac: true, k: 'grupos', una: 'Grupo', plural: 'Grupos', ning: 'Ningún grupo', titulo: 'Por grupo', medida: 'Inflación anual', kick: 'Inflación por grupo de gasto',
      ref: D => `Total nacional: ${fmt(D.hero.tasa_inflacion)} %`,
      tip: x => `${nm(x.grupo)} · ${nm(x.division)}`,
      nom: x => nm(x.grupo), sub: x => nm(x.division),   // la división va como línea pequeña: el nombre del grupo solo es ambiguo
      val: x => x.var_anual, valTxt: x => fmt(x.var_anual) + ' %', vr: x => x.var_anual_pp,
      ord: (a, b) => (a.puesto_anual == null ? 1e9 : a.puesto_anual) - (b.puesto_anual == null ? 1e9 : b.puesto_anual),
      serie: x => x.serie_12m, topSub: x => `hoy ${fmt(x.var_anual)} %`,
      hero: (x, D) => { const i = ((D.dimensiones.divisiones || {}).items || []).findIndex(d => d.codigo === x.division_codigo);
        return {ttl: nm(x.grupo), big: fmt(x.var_anual), unit: '%', com: x.comentario_popular,
        filas: `<div><span class="mute">Variación del mes</span><b>${fmt(x.var_mensual)} %</b></div>`
          + vp('Vs. mes anterior', x.cambio_mes_pp, sg(x.cambio_mes_pp)) + vp('Vs. hace un año', x.var_anual_pp, sg(x.var_anual_pp))
          + vp('Frente al total nacional', brecha(x), sg(brecha(x)))
          + `<div><span class="mute">División</span><b>${i >= 0 ? `<button type="button" class="dlink" data-e="${i}" data-v="div" title="Ver el detalle de la división">${esc(nm(x.division))}</button>` : esc(nm(x.division))}</b></div>`}; },   // el grupo abre la ficha de su división
      trayMes: {lbl: 'Historial', sinMes: true, mm: d => d.serie_mismo_mes, mes: D => { const p = D.periodo || {}, t = String(p.mes_nombre || p.etiqueta || '').trim().split(/\s+/)[0]; return t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : 'Último mes'; }},
      // Botón "Subclases" (barra): las subclases del grupo elegido con su inflación anual y la variación del mes; cada fila abre la ficha de la subclase
      lista: {lbl: 'Subclases', plural: 'Subclases', una: 'Subclase', h3: 'Inflación anual',
        nota: 'Inflación anual de cada subclase del grupo; debajo, la variación del mes. Toca una fila para ver la subclase.',
        get: (d, D) => { const its = (D.dimensiones.subclases || {}).items || [];
          return its.map((x, i) => ({x, i})).filter(({x}) => x.grupo_codigo === d.codigo).sort((a, b) => b.x.var_anual - a.x.var_anual).map(({x, i}) => ({nombre: corto(nm(x.subclase)), cel: celTasa(x), abre: {v: 'sub', e: i}})); },
        ref: d => ({nom: 'Total ' + corto(nm(d.grupo), 60), cel: celTasa(d)})}
    },
    sub: {
      panelNac: true, k: 'subclases', una: 'Subclase', plural: 'Subclases', ning: 'Ninguna subclase', titulo: 'Por subclase', medida: 'Inflación anual', kick: 'Inflación por subclase de gasto',
      ref: D => `Total nacional: ${fmt(D.hero.tasa_inflacion)} %`,
      tip: x => nm(x.subclase),
      nom: x => corto(nm(x.subclase)), sub: x => corto(nm(x.grupo), 60),   // el grupo va como línea pequeña; el nombre completo de la subclase (a veces de más de 200 caracteres) queda en la ficha
      val: x => x.var_anual, valTxt: x => fmt(x.var_anual) + ' %', vr: x => x.var_anual_pp,
      ord: (a, b) => (a.puesto_anual == null ? 1e9 : a.puesto_anual) - (b.puesto_anual == null ? 1e9 : b.puesto_anual),
      serie: x => x.serie_12m, topSub: x => `hoy ${fmt(x.var_anual)} %`,
      // Buscador + filtro por división sobre la tabla de Nacional (188 filas): el texto busca en subclase, grupo y división, sin tildes ni mayúsculas
      buscar: {ph: 'Buscar subclase, grupo o división…', aria: 'Buscar subclases', todas: 'Todas las divisiones',
        q: x => `${x.subclase} ${x.grupo} ${x.division}`, g: x => x.division_codigo, gl: x => nm(x.division)},
      hero: (x, D) => { const ig = ((D.dimensiones.grupos || {}).items || []).findIndex(g => g.codigo === x.grupo_codigo), id = ((D.dimensiones.divisiones || {}).items || []).findIndex(d => d.codigo === x.division_codigo),
          lk = (i, v, t, ttl) => i >= 0 ? `<button type="button" class="dlink" data-e="${i}" data-v="${v}" title="${ttl}">${esc(nm(t))}</button>` : esc(nm(t)),
          largo = nm(x.subclase) !== corto(nm(x.subclase), 90);
        return {ttl: corto(nm(x.subclase), 90), big: fmt(x.var_anual), unit: '%', com: x.comentario_popular,
        filas: `<div><span class="mute">Variación del mes</span><b>${fmt(x.var_mensual)} %</b></div>`
          + vp('Vs. mes anterior', x.cambio_mes_pp, sg(x.cambio_mes_pp)) + vp('Vs. hace un año', x.var_anual_pp, sg(x.var_anual_pp))
          + vp('Frente al total nacional', brecha(x), sg(brecha(x)))
          + `<div><span class="mute">Acumulada en el año</span><b>${fmt(x.var_acumulada)} %</b></div>`
          + `<div><span class="mute">Aporte a la inflación anual</span><b>${fmt(x.contrib_anual_pp)} pp</b></div>`
          + `<div><span class="mute">Aporte del mes</span><b>${fmt(x.contrib_mensual_pp)} pp</b></div>`
          + `<div><span class="mute">Grupo</span><b>${lk(ig, 'gru', x.grupo, 'Ver el detalle del grupo')}</b></div>`   // la subclase abre la ficha de su grupo y de su división
          + `<div><span class="mute">División</span><b>${lk(id, 'div', x.division, 'Ver el detalle de la división')}</b></div>`
          + (largo ? `<div><span class="mute">Descripción</span><b>${esc(nm(x.subclase))}</b></div>` : '')}; },
      trayMes: {lbl: 'Historial', sinMes: true, mm: d => d.serie_mismo_mes, mes: D => { const p = D.periodo || {}, t = String(p.mes_nombre || p.etiqueta || '').trim().split(/\s+/)[0]; return t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : 'Último mes'; }}
    }
  }
});

};

/* ===================== PÁGINA: narcotrafico ===================== */
PAGINAS.narcotrafico = function () {
/* ===================== 2. CONFIGURACIÓN ===================== */
const {fmt, sg, cls, flecha, vp, esc} = AV;
// Unidad base: toneladas (sin índice; las cifras son reales)
const UN = D => (D.hero && D.hero.unidad) || 't';
// Cada tema trae su propio último mes (D.periodo_temas = {cocaina, base_coca, laboratorios}); D.periodo es el más antiguo de los tres.
// Si los meses coinciden todo se ve como siempre; si difieren, cada tema, su foco y sus gráficas llevan su mes (y el título del header los lista).
const perTema = (D, cod) => D.periodo_temas[cod];
const mesUnico = D => { const pt = Object.values(D.periodo_temas || {}); return pt.every(p => p.anio === pt[0].anio && p.mes_num === pt[0].mes_num); };
// Decimales de los % de las gráficas de línea (departamentos): 3 si < 0,1, 2 si < 10 y 1 si >= 10
const dq = n => n == null || n === 0 ? 1 : Math.abs(n) < 0.1 ? 3 : Math.abs(n) < 10 ? 2 : 1;
// Toneladas físicas (cocaína y base de coca): 3 decimales si < 1, 2 si < 10, 1 si >= 10
const tdec = n => n == null || n === 0 ? 0 : Math.abs(n) < 1 ? 3 : Math.abs(n) < 10 ? 2 : 1;
const tq = n => fmt(n, tdec(n));
const pct = (v, d = 2) => v == null ? '—' : sg(v, d) + ' %';
const celda = (l, t, c = '') => `<div><span class="mute">${l}</span><b${c ? ` class="${c}"` : ''}>${t}</b></div>`;
// Destrucción de Infraestructura: "unidades" ("unidad" cuando es 1)
// Solo la cifra (sin unidad): para listados cuyo encabezado ya dice la unidad (unCab)
const natNum = (v, x) => v == null ? '—' : x.unidad_nativa === 'und' ? fmt(v, 0) : tq(v);
const unCab = x => x.unidad_nativa === 'und' ? 'Unidades' : 'Toneladas';
const natTxt = (v, x) => v == null ? '—' : x.unidad_nativa === 'und' ? `${fmt(v, 0)} ${Math.round(v) === 1 ? 'unidad' : 'unidades'}` : `${tq(v)} t`;
// Nombres cortos solo en la lista de Nacional; en los demás paneles se dejan largos
const NCORTO = {cocaina: 'Cocaína', base_coca: 'Base de coca', laboratorios: 'Laboratorios'};
// Títulos estandarizados de los 3 temas (cápsulas de Por tema y título del foco)
const NTEMA = {cocaina: 'Incautación Cocaína', base_coca: 'Incautación Base de Coca', laboratorios: 'Destrucción de Infraestructura'};
// Nombres cortos para el selector de temas del celular
const NTEMA_C = {cocaina: 'Incauta Coca', base_coca: 'Incauta Base', laboratorios: 'Destrucción Infra'};
const nomUn = x => x.unidad_nativa === 'und' ? 'Laboratorios' : 'Toneladas';

// Desglose físico de un territorio: cocaína, base de coca y laboratorios (omite lo que está en cero)
const desglose = x => [x.cocaina_t > 0 ? `Cocaína ${tq(x.cocaina_t)} t` : '', x.base_coca_t > 0 ? `Base de coca ${tq(x.base_coca_t)} t` : '',
  x.laboratorios > 0 ? `Infraestructura ${fmt(x.laboratorios, 0)} ${Math.round(x.laboratorios) === 1 ? 'unidad' : 'unidades'}` : ''].filter(Boolean).join(' · ');

// Resumen de un departamento (último mes): por tema, la cantidad real (cocaína y base de coca en t; infraestructura en unidades)
// y debajo el % que esa cantidad representa del total nacional del tema en el mes (Colombia + exterior, igual que la cifra grande y que Por tema)
const FICHAS_DEP = [{c: 'cocaina', f: 'cocaina_t', l: 'Cocaína'}, {c: 'base_coca', f: 'base_coca_t', l: 'Base de coca'}, {c: 'laboratorios', f: 'laboratorios', l: 'Infraestructura destruida', und: true}];
const resumenDep = (x, D) => {
  const pc = (v, cod) => { const t = (((D.dimensiones || {}).componentes || {}).items || []).find(i => i.codigo === cod), tot = t && t.cantidad_nativa, p = tot > 0 ? 100 * (v || 0) / tot : null;
      return p == null ? '' : `${fmt(p, p < 1 ? 2 : 1)} %`; },
    fs = FICHAS_DEP.filter(t => x[t.f] != null);
  // El JSON por tema trae solo la cifra del tema del listado (las otras, null): una sola ficha, con el mes de ese tema
  return {kick: '', ttl: fs.length === 1 ? `${x.nombre} - ${perTema(D, fs[0].c).mes_nombre}` : x.nombre, big: null,   // sin cifra grande: solo la ficha del tema
    cel: fs.map(t => { const v = x[t.f] || 0, l = Math.round(v);
      return t.und ? {l: t.l, v: fmt(l, 0), u: l === 1 ? 'unidad' : 'unidades', p: pc(l, t.c)} : {l: t.l, v: tq(v), u: 't', p: pc(v, t.c)}; }),
    src: 'Debajo de cada cifra: % del total nacional de ese tema en el mes (Colombia + exterior). En municipios: % del total del departamento; "El resto" agrupa los de cifras menores a 0,0005 t.'}; };

// Ventana móvil por tema (Dptos): tres gráficas independientes, cada una con su unidad (t o unidades) y su propia escala real.
// Los temas vienen en item.serie_anios[].temas en este orden: cocaína, base de coca, laboratorios (se muestra como destrucción de infraestructura)
const TEMAS_TRIM = [{j: 0, c: 'cocaina'}, {j: 1, c: 'base_coca'}, {j: 2, c: 'laboratorios'}];
// Cada tema trae su ventana móvil por año con SUS meses en item.serie_anios[] (el valor del tema, en temas[j]; el listado por tema solo llena el suyo)
const serieDepTema = (x, c, j) => (x.serie_anios || []).map(p => ({mes: p.mes, anio: p.anio, valor: ((p.temas || [])[j] || {}).valor || 0}));
const temasDe = x => TEMAS_TRIM.filter(({c}) => x[CAMPO_DEP[c]] != null);   // v5.0: el JSON por tema trae un solo tema por departamento (las otras cifras, null)
const graficasDep = x => temasDe(x).map(({j, c}) => { const und = c === 'laboratorios', sa = serieDepTema(x, c, j);
  const datos = sa.map((p, i) => { const v = p.valor || 0, pv = i ? sa[i - 1].valor : null;
    return {mes: p.mes, rango: p.mes, anio: p.anio, valor: v, valor_hace_12: pv, var_anual_pct: pv > 0 ? +((v - pv) / pv * 100).toFixed(2) : null, und}; });
  return {lbl: NTEMA[c], titulo: NTEMA[c], sub: und ? 'unidades' : 'toneladas (t)', datos, ov: {alto: 128, compacto: true}}; });
const tituloTresTrim = x => { const ss = temasDe(x).map(({j, c}) => serieDepTema(x, c, j)).filter(sa => sa.length), sa = ss[0] || [], f = sa[0], l = sa[sa.length - 1],
    mms = [...new Set(ss.map(t => String(t[0].mes).replace(/\s+\d{2}\b/g, '')))], mm = mms.length === 1 ? mms[0] : '';   // si cada tema llega a un mes distinto no se nombra un rango único (cada gráfica trae el suyo)
  return [x.nombre, 'Ventana móvil, por año'].filter(Boolean).join(' · ') + '\n' + [mm, f && l ? `${f.anio}–${l.anio}` : ''].filter(Boolean).join(' · '); };   // dos líneas: departamento + nombre del bloque / rango de meses + años
const LEY_TRIM = '<span class="up">●</span> por encima del mismo periodo del año anterior &nbsp; <span class="dn">●</span> por debajo';

// Municipios de un departamento (Dptos > mes): cantidad real de cada tema y, al lado, su % respecto al total del departamento en ese tema (sin barra).
// Los municipios cuyas cifras se verían en cero (menos de 0,0005 t y sin infraestructura) se agrupan en "El resto", que suma sus cantidades; los de infraestructura (aunque sea 1 unidad) van aparte. Sin datos: no se listan
const hijosDep = x => { const T = {c: x.cocaina_t || 0, b: x.base_coca_t || 0, l: Math.round(x.laboratorios || 0)},
    pct = (v, t) => { const p = t > 0 ? 100 * v / t : null; return p == null ? '' : `${fmt(p, p < 1 ? 2 : 1)} %`; },
    ton = v => v > 0 && Number(v.toFixed(tdec(v))) > 0,
    mk = (c, b, l) => [ton(c) ? {l: 'Coca', v: `${tq(c)} t`, p: pct(c, T.c)} : null, ton(b) ? {l: 'Base', v: `${tq(b)} t`, p: pct(b, T.b)} : null,
      l > 0 ? {l: 'Infra', v: `${fmt(l, 0)} ${l === 1 ? 'ud' : 'uds'}`, p: pct(l, T.l)} : null].filter(Boolean),
    con = [...(x.hijos || [])].filter(h => h.cocaina_t > 0 || h.base_coca_t > 0 || h.laboratorios > 0).sort((a, b) => b.cantidad - a.cantidad)
      .map(h => ({h, chips: mk(h.cocaina_t || 0, h.base_coca_t || 0, Math.round(h.laboratorios || 0))})),
    out = con.filter(e => e.chips.length).map(e => ({nombre: e.h.nombre, valTxt: '', delta: 0, sub: '', w: 0, chips: e.chips})),
    resto = con.filter(e => !e.chips.length).map(e => e.h), sm = k => resto.reduce((a, h) => a + (h[k] || 0), 0);
  if (resto.length) { const chips = mk(sm('cocaina_t'), sm('base_coca_t'), Math.round(sm('laboratorios'))); if (chips.length) out.push({nombre: 'El resto', valTxt: '', delta: 0, sub: '', w: 0, chips, sinRk: true}); }
  out.total = con.length;   // municipios con datos (El resto cuenta todos los que agrupa)
  return out; };

// Dónde se incautó un tema: Colombia y exterior (ambos suman el tema). Cantidad real; debajo, la variación frente al mismo mes del año anterior.
const hijosComp = x => { const hs = [...(x.hijos || [])].sort((a, b) => b.cantidad - a.cantidad), mx = Math.max(...hs.map(h => h.participacion_pct || 0), .01);
  return hs.map(h => ({nombre: h.nombre, val: h.cantidad_nativa, valTxt: natTxt(h.cantidad_nativa, x), delta: 0,
    det: '',
    sub: `${fmt(h.participacion_pct, 1)} %`, w: 100 * (h.participacion_pct || 0) / mx})); };
// Departamentos de un tema (Por tema > mes): cantidad real y % de aporte al total del tema, de mayor a menor
const CAMPO_DEP = {cocaina: 'cocaina_t', base_coca: 'base_coca_t', laboratorios: 'laboratorios'};
// Cada tema trae su listado de departamentos (dimensiones.departamentos.por_tema[tema].items, solo con las cifras de ese tema)
const depItems = (D, cod) => (((D.dimensiones.departamentos || {}).por_tema || {})[cod] || {}).items || [];
// Una fila solo se muestra si su cifra, con los decimales que se ven, no queda en 0 (p. ej. 0,0004 t se vería "0,000"). Unidades (und): enteras, basta con > 0
const verCifra = (v, x) => v > 0 && (x.unidad_nativa === 'und' || Number(v.toFixed(tdec(v))) > 0);
// Aviso de los departamentos con cifra mayor que 0 pero demasiado pequeña para mostrarse (menos de 0,0005 t = medio kilo)
const omitidosTxt = (x, D) => { const c = CAMPO_DEP[x.codigo], n = depItems(D, x.codigo).filter(h => h[c] > 0 && !verCifra(h[c], x)).length;
  return n ? ` No se muestran ${n} ${n === 1 ? 'departamento' : 'departamentos'} con menos de 0,0005 t (medio kilo).` : ''; };
const deptosTema = (x, D) => { const c = CAMPO_DEP[x.codigo], tot = x.cantidad_nativa;
  const hs = depItems(D, x.codigo).filter(h => verCifra(h[c], x)).sort((a, b) => b[c] - a[c]), mx = hs.length ? hs[0][c] : 1;
  return hs.map(h => { const p = tot > 0 ? 100 * h[c] / tot : null;
    return {nombre: h.nombre, valTxt: natNum(h[c], x), delta: 0, det: '', sub: p == null ? '' : `${fmt(p, p < 1 ? 2 : 1)} %`, w: 100 * h[c] / mx}; }); };
// Países del exterior (cada tema trae los suyos): cantidad real y peso dentro del exterior
const paisesGet = x => { const hs = (x.paises || []).filter(h => verCifra(h.cantidad, x)).sort((a, b) => b.cantidad - a.cantidad), mx = Math.max(...hs.map(h => h.participacion_pct || 0), .01);
  return hs.map(h => ({nombre: h.nombre, valTxt: natNum(h.cantidad, x), delta: 0, det: '', sub: `${fmt(h.participacion_pct, 1)} %`, w: 100 * (h.participacion_pct || 0) / mx})); };

// Campos comunes de las dimensiones
const base = k => ({
  k, medida: D => `${UN(D)} incautadas`, ref: () => '',
  nom: x => x.nombre, val: x => x.cantidad, valTxt: x => tq(x.cantidad), vr: x => x.var_anual_pct,
  opt: x => `${tq(x.cantidad)} t · ${x.nombre}`,
  ord: (a, b) => a.puesto_cantidad - b.puesto_cantidad, serie: x => x.serie_12m, top: false
});

// Listado de Dptos (POR TEMA, con el selector de tema de la vista): ordenado por la participación del departamento en ese tema en los últimos 5 meses
// (JSON: participacion_ventana_pct = su % del tema sobre Colombia). El detalle (cifra grande, cantidades, municipios) sigue siendo del último mes
const pvDep = x => x.participacion_ventana_pct;
const pctDep = x => { const n = pvDep(x); return `${fmt(n, n != null && n < 1 ? 2 : 1)} %`; };
const TN_DEP = {cocaina: 'cocaína incautada', base_coca: 'base de coca incautada', laboratorios: 'infraestructura destruida'};
const medidaDep = (D, t) => { const vt = (((D.dimensiones.departamentos || {}).por_tema || {})[t] || {}).ventana;
  return vt && vt.etiqueta ? `Últimos ${vt.meses} meses · ${vt.etiqueta} · % de participación en ${TN_DEP[t]}` : ''; };
// Fila de un departamento (Dptos): secuencial, nombre y % de participación total (sin barra)
const filaDep = x => ({solo: true, valTxt: pctDep(x)});

// Unidad según el tema: toneladas (cocaína, base de coca) o laboratorios (und)
const unTxt = x => x.unidad_nativa === 'und' ? 'unidades' : 'toneladas (t)';
const anioDe = p => { if (!p) return null; if (p.anio) return +p.anio; const m = /(\d{2})\s*$/.exec(String(p.rango || p.mes || '')); return m ? 2000 + +m[1] : null; };
// Ventana móvil: mismos 5 meses (p. ej. Jun–Oct) en cada año, 2022–2026
const tituloTrim = (D, s) => { const sa = s.d.serie_anios || [], f = sa[0], l = sa[sa.length - 1], a0 = anioDe(f), a1 = anioDe(l),
  mm = String((l && (l.rango || l.mes)) || '').replace(/\s+\d{2}\b/g, '');
  return [NTEMA[s.d.codigo] || s.d.nombre, ['Ventana móvil, por año', mm, a0 && a1 ? `${a0}–${a1}` : '', unTxt(s.d)].filter(Boolean).join(' · ')]; };

// Trimestre móvil: los mismos 3 meses (p. ej. Ago–Oct) en cada año, 2022–2026 (serie_trim del JSON, vista v4.17)
const tituloTrimestre = (D, s) => { const st = s.d.serie_trim || [], f = st[0], l = st[st.length - 1], a0 = anioDe(f), a1 = anioDe(l),
  mm = String((l && (l.rango || l.mes)) || '').replace(/\s+\d{2}\b/g, '');
  return [NTEMA[s.d.codigo] || s.d.nombre, ['Trimestre móvil, por año', mm, a0 && a1 ? `${a0}–${a1}` : '', unTxt(s.d)].filter(Boolean).join(' · ')]; };

// Mismo mes por año (Por tema): el último mes cargado (p. ej. Octubre) y los 4 años anteriores; misma gráfica de barras que el trimestre móvil
// Meses anteriores (Por tema, bajo la cifra grande): los 4 meses previos al último, cada uno con su cantidad y su variación frente al mes inmediatamente anterior a él
const mesesPrevios = (d, n = 4) => { const s = (d.serie_12m || []).filter(p => p.valor != null), out = [];
  for (let i = s.length - 2; i >= Math.max(1, s.length - 1 - n); i--) { const p = s[i], a = s[i - 1], v = a && a.valor > 0 ? (p.valor - a.valor) / a.valor * 100 : null;
    out.push(`<div class="tm-pr"><span class="tm-m">${esc(abrMes(p.mes))}</span><b>${natTxt(p.valor, d, true)}</b><span class="tm-v ${cls(v)}">${v == null ? '—' : `${flecha(v)} ${pct(v, 1)}`}</span></div>`); }
  return out.length ? `<div class="tm-prev"><div class="tm-pt">Meses anteriores · vs. mes inmediatamente anterior</div>${out.join('')}</div>` : ''; };
const tituloMismoMes = (D, s) => { const m = s.d.serie_mismo_mes || [], f = m[0], l = m[m.length - 1];
  return [NTEMA[s.d.codigo] || s.d.nombre, ['Mismo mes por año', perTema(D, s.d.codigo).mes_nombre, f && l ? `${f.anio}–${l.anio}` : '', unTxt(s.d)].filter(Boolean).join(' · ')]; };

// Foco del mes (Por tema): cifra del mes, vs. mes anterior (últimos 2 puntos de serie_12m) y vs. mismo mes del año anterior (dato interanual del JSON)
const abrMes = m => { const s = String(m || '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1, 3).toLowerCase() : ''; };
const focoTema = (x, D) => {
  const s = (x.serie_12m || []).filter(p => p.valor != null), u = s[s.length - 1], p0 = s[s.length - 2], per = perTema(D, x.codigo), mes = per.mes_nombre || (u ? u.mes : ''),
    anio = per.anio || (u && u.anio) || '', und = x.unidad_nativa === 'und';
  const vMes = u && p0 && p0.valor > 0 ? (u.valor - p0.valor) / p0.valor * 100 : null,
    lMes = p0 ? `vs. ${abrMes(p0.mes)} ${p0.anio || ''}`.trim() + ` (${natTxt(p0.valor, x, true)})` : 'vs. mes anterior',
    lAnio = `vs. ${abrMes(u ? u.mes : mes)} ${anio ? anio - 1 : ''}`.trim() + (x.cantidad_nativa_hace_12 != null ? ` (${natTxt(x.cantidad_nativa_hace_12, x, true)})` : '');
  const tema = NTEMA[x.codigo] || x.nombre, tit = `${mes} - ${tema}`;
  return {kick: mes, kc: tit, ttl: tit, dv: vMes == null || !p0 ? null : {v: vMes, l: abrMes(p0.mes)},   // dv: variación de la cifra grande frente al mes inmediatamente anterior (al lado del número)
       
    big: und ? fmt(x.cantidad_nativa, 0) : tq(x.cantidad_nativa), unit: und ? (Math.round(x.cantidad_nativa) === 1 ? 'unidad' : 'unidades') : 'toneladas',
    filas: (vMes == null ? celda(lMes, '—') : vp(lMes, vMes, pct(vMes, 1)))
      + (x.var_anual_pct == null ? celda(lAnio, '—') : vp(lAnio, x.var_anual_pct, pct(x.var_anual_pct, 1))),
    src: `${per.etiqueta} · Fuente: ${String(D.fuente).replace(/\s*\(.*\)\s*$/, '')}`};   // una sola línea (sin los códigos de los datasets)
};

AV.init({
  ind: 'narcotrafico', title: 'Narcotráfico', docTitle: 'Narcotráfico',
  vista0: 'gral', tabMes: 'comp', sinTotal: true, vistaBarra: true,   // tabMes: la pestaña "Por tema" toma el nombre del último mes cargado (p. ej. Octubre) o, si los temas difieren, el rango (Oct–Nov)
  etqTemas: {cocaina: 'Coca', base_coca: 'Base', laboratorios: 'Labs'},   // título del header con el mes de cada tema cuando difieren (p. ej. "Narcotráfico - Coca Nov · Base Oct · Labs Nov")
    // sin índice: no hay ficha Total; se abre en General (resumen de los 3 temas); "Por tema" = detalle de cada tema
  pmov: {meses: 5, card: 'Ventana móvil', ant: 'mismo periodo del año anterior'},   // ventana móvil (los últimos 5 meses, p. ej. Jun–Oct) de cada año; igual a cfg.ven_n del SQL
  deltaMes: () => null,   // sin índice no hay flecha de variación mensual en el título
  // Panorama (cfg.panorama): botones de tema + trimestre móvil por año + últimos 12 meses (izquierda); tendencia de 5 meses + hallazgo panorama (derecha). Todo sigue al botón elegido.
  // cfg.general ya no dibuja una vista: solo aporta la configuración de la tendencia y de las unidades.
  // tendencia: 3 tarjetas con la misma lógica del index (pendiente de Theil-Sen de los últimos 5 meses, en % por mes); en narcotráfico más es mejora (verde) y menos deterioro (rojo)
  panorama: {dim: 'comp', orden: ['cocaina', 'base_coca', 'laboratorios'],
    btn: {cocaina: 'Incautación', base_coca: 'Base', laboratorios: 'Destrucción'},
    graficas: [
      {lbl: 'Trimestre móvil', titulo: tituloTrimestre, datos: d => d.serie_trim, anual: true, req: 'serie_trim', ov: {alto: 190}},   // serie_trim: vista v4.17 (3 meses que terminan en el último mes, por año)
      {lbl: 'Últimos 12 meses', titulo: (D, s) => [NTEMA[s.d.codigo] || s.d.nombre, `Últimos 12 meses · ${unTxt(s.d)}`], datos: d => d.serie_12m, ov: {alto: 190}}],
    nota: (d, D) => `Fuente: ${esc(String(D.fuente).replace(/\s*\(.*\)\s*$/, '').replace(/\s*[-–]\s*Mindefensa\s*$/i, ''))}`},
  general: {dim: 'comp', orden: ['cocaina', 'base_coca', 'laboratorios'], escalaPropia: true,
    tendencia: {n: 5, decPend: 1, bajaEsBuena: false},
    graf: 'Incautaciones por variable: ventana móvil, por año',
    // Títulos propios de General (laboratorios = infraestructura destruida)
    card: x => ({nom: {cocaina: 'Incautación Cocaína', base_coca: 'Base de coca incautada', laboratorios: 'Destrucción de infraestructura'}[x.codigo] || x.nombre,
      sub: x.unidad_nativa === 'und' ? 'Unidades' : 'Toneladas',   // etiqueta de unidad bajo el título
      big: x.unidad_nativa === 'und' ? fmt(x.cantidad_nativa, 0) : tq(x.cantidad_nativa), unit: x.unidad_nativa === 'und' ? 'Infraestructuras' : 'Toneladas'}),
    serie: (x, mx) => ({nombre: NCORTO[x.codigo] || x.nombre, unidad: x.unidad_nativa === 'und' ? 'labs' : 't', dec: x.unidad_nativa === 'und' ? 0 : tdec(mx)}),
    refHero: D => `Tendencia: cambio mensual promedio de los últimos 5 meses, en % por mes respecto a su promedio (pendiente de Theil-Sen). Verde si sube, rojo si baja. Unidades: cocaína y base de coca en toneladas (t), infraestructura destruida en unidades (und). Toca un tema para ver su detalle.`},
  g: {dec: (d, ctx, s) => { const mx = Math.max(0, ...d.map(p => p.valor)); return s && s.tipo === 'comp' ? (s.d.unidad_nativa === 'und' ? 0 : tdec(mx)) : s && s.tipo === 'dep' ? (d.some(p => p.und) ? 0 : tdec(mx)) : dq(mx); },
    unit: (ctx, D, s, d) => s && s.tipo === 'comp' ? (s.d.unidad_nativa === 'und' ? ' unidades' : ' t') : s && s.tipo === 'dep' ? (d && d.some(p => p.und) ? ' unidades' : ' t') : ' ' + UN(D), vd: 1, vs: ' %', vf: 'var_anual_pct', useBanda: false,
    ley: '<span class="up">●</span> por encima del mismo mes del año anterior &nbsp; <span class="dn">●</span> por debajo', nulo: () => '', calcMM: false,
    por: {dep: {barras: true},   // Dptos: barras verticales por ventana móvil (una gráfica por tema)
          comp: {barras: true}}},                     // Temas: la gráfica de ventana móvil también son barras
  tit: {ent: D => `${UN(D)} por mes: últimos 12 meses`},
  // No hay indicador principal; los destacados que no son de un tema se muestran todos
  esNac: x => x.tipo === 'indicador',
  esVarMes: () => false,
  dims: {
    comp: {...base('componentes'), una: 'Tema', plural: 'Temas', ning: 'Ningún tema', titulo: 'Tema', kick: 'Tema',
      medida: () => '',
      orden: ['cocaina', 'base_coca', 'laboratorios'],   // orden del selector: 1 Cocaína, 2 Base de coca, 3 Laboratorios
      nom: x => NTEMA[x.codigo] || x.nombre,
      nomCorto: x => NTEMA_C[x.codigo] || NTEMA[x.codigo] || x.nombre,   // selector desplegable (celular)
      valTxt: x => natTxt(x.cantidad_nativa, x, true),
      val: x => Math.abs(x.var_anual_pct || 0),
      // Panel derecho = selector de tema con su tendencia (Theil-Sen, 5 meses; misma lógica de General) y su unidad
      focoLimpio: true,   // foco del mes: título "Mes - Tema", cifra a la izquierda y comparativas enfrente; países colapsables
      selLimpio: true,   // cápsulas simples: título, y debajo rango + tendencia (sin número ni unidad)
      selNota: D => `Tendencia: cambio mensual promedio de los últimos 5 meses, en % por mes respecto a su promedio (pendiente de Theil-Sen). Verde si sube, rojo si baja. Toca un tema para ver el foco de ${mesUnico(D) ? esc(D.periodo.mes_nombre) : 'su último mes (' + esc(Object.entries(NCORTO).map(([c, l]) => `${l} ${abrMes(perTema(D, c).mes_nombre)}`).join(' · ')) + ')'} y su trayectoria.`,
      // Columna izquierda: foco del mes (+ origen Colombia/Exterior y países si hay) y trayectoria temporal
      foco: focoTema,
      graficas: [
        {lbl: 'Ventana móvil', titulo: tituloTrim, datos: d => d.serie_anios, anual: true, ov: {alto: 270}},
        {lbl: 'Últimos 12 meses', titulo: (D, s) => [NTEMA[s.d.codigo] || s.d.nombre, `Últimos 12 meses · ${unTxt(s.d)}`], datos: d => d.serie_12m, ov: {alto: 225}}
      ],
      fxMes: {prev: d => mesesPrevios(d), graf: {lbl: 'Mismo mes por año', titulo: tituloMismoMes, datos: d => d.serie_mismo_mes, mm: true, ov: {alto: 190, vf: 'var_anual_pct', vd: 1, vs: ' %'}}},   // línea con un punto por año (el último, hueco); bajo cada año, el cambio % frente al año anterior,   // Por tema: botones de tema + mismo mes por año + departamentos (izquierda) y cifra del mes (derecha); sin Trayectoria
      fxTop: 1, fxTray: 0, fxTrayLbl: 'Trayectoria',   // botones principales: [Trayectoria | <Mes>]. Trayectoria = 12 meses arriba + ventana móvil debajo; <Mes> = resumen del mes + departamentos   // panel superior = pestañas [Últimos 12 meses (graficas[1]) | mes]; panel inferior = Ventana móvil fijo (graficas[0])
      hijos: {label: x => x.codigo === 'laboratorios' ? 'Dónde se destruyeron' : 'Dónde se incautó', get: hijosComp,
        titulo: x => (x.codigo === 'laboratorios' ? 'Dónde se destruyeron' : 'Origen') + ' · Colombia vs. Exterior',
        nota: (d, D) => `Cantidad real en Colombia y en el exterior; ambas suman el total de ${esc(d.nombre.toLowerCase())}. A la derecha, su peso dentro del total (la barra muestra ese mismo peso); debajo, el cambio frente al mismo mes del año anterior.`},
      // Departamentos del mes para el tema elegido: cantidad real y % de aporte al total del tema (Colombia + exterior)
      fxDep: {label: 'Departamentos', titulo: 'Departamentos', get: deptosTema, rank: true, unidad: unCab, subCab: '% del total', conteo: false,
        nota: (d, D) => `Cantidad real por departamento y, debajo, su % de aporte al total de ${esc(d.nombre.toLowerCase())} del mes (Colombia + exterior). Los departamentos suman solo lo ocurrido en Colombia.${omitidosTxt(d, D)} La barra muestra la cantidad relativa al mayor.`},
      // Países: solo si el tema trae países (cocaína); sin elementos no se muestra nada
      hijos2: {label: 'Países', titulo: 'Países del exterior', get: paisesGet, unidad: unCab, subCab: '% del exterior', conteo: false,
        nota: (d, D) => `Cantidad real por país del exterior; a la derecha, su peso dentro del exterior. La barra muestra ese mismo peso.`}},
    // Departamentos y municipios: solo informativos (cifra real + % de las toneladas del mes), sin comparación con el año anterior
    // Vista en bloques (dim.tres): resumen del departamento + municipios con scroll arriba, y tres gráficas de ventana móvil (una por tema) debajo; selector a la derecha
    dep: {...base('departamentos'), selDer: true, porTema: {lista: [{c: 'cocaina', l: 'Cocaína'}, {c: 'base_coca', l: 'Base de coca'}, {c: 'laboratorios', l: 'Infraestructura'}]},
      fila: filaDep, vr: () => null, medida: (D, t) => medidaDep(D, t), ref: () => '',
      // Orden por % de participación total de la ventana (mayor a menor); no se listan los departamentos sin participación en el tema
      filtro: x => pvDep(x) != null, ord: (a, b) => pvDep(b) - pvDep(a) || a.puesto_cantidad - b.puesto_cantidad,
      valTxt: x => pctDep(x), opt: x => `${pctDep(x)} · ${x.nombre}`, sub: x => desglose(x), una: 'Departamento', plural: 'Departamentos', ning: 'Ningún departamento', titulo: 'Por departamento', kick: 'Aporte por departamento',
      tres: {resumen: resumenDep, graficas: graficasDep, titulo: tituloTresTrim, ley: LEY_TRIM, lbl: 'Ventana móvil',
        tabs: {tray: 'Trayectoria', mes: (D, t) => perTema(D, t).mes_nombre}},   // botones [Trayectoria | <mes del tema elegido>] sobre el selector: el mes = ficha + municipios; Trayectoria = las gráficas
      hijos: {label: 'Municipios', get: hijosDep, nota: ''}}
  }
});

};

/* ===================== PÁGINA: terrorismo ===================== */
PAGINAS.terrorismo = function () {
/* ===================== 2. CONFIGURACIÓN ===================== */
const {fmt, sg, cls, flecha, vp, esc} = AV;

// ---------- 1. Formatos y unidades (sin índice: las cifras son reales; cada tema trae la suya: terrorismo = eventos, masacres = víctimas, Fuerza Pública = afectados) ----------
const fm0 = n => fmt(n, 0);
const pct = (v, d = 2) => v == null ? '—' : sg(v, d) + ' %';
// Cada tema trae su propio último mes (D.periodo_temas = {F, T, M}); D.periodo es el más antiguo de los disponibles.
// Si los meses coinciden todo se ve como siempre; si difieren, cada tema, su foco y sus gráficas llevan su mes (y el título del header los lista).
const perTema = (D, cod) => D.periodo_temas[cod];
const mesUnico = D => { const pt = Object.values(D.periodo_temas || {}); return pt.every(p => p.anio === pt[0].anio && p.mes_num === pt[0].mes_num); };
const celda = (l, t, c = '') => `<div><span class="mute">${l}</span><b${c ? ` class="${c}"` : ''}>${t}</b></div>`;
const und = x => x.unidad || 'hechos';
const natTxt = (v, x) => v == null ? '—' : `${fm0(v)} ${und(x)}`;
const cap = s => s ? s.charAt(0).toUpperCase() + s.slice(1) : s;
const UN_T = {F: 'afectados', T: 'eventos', M: 'víctimas'};

// ---------- 2. Nombres de los temas ----------
// Nombres cortos solo en la lista de Panorama / General; en los demás paneles se dejan largos
const NCORTO = {F: 'Fuerza Pública', T: 'Terrorismo', M: 'Masacres'};
// Títulos estandarizados de los 3 temas (cápsulas de Por tema y título del foco)
const NTEMA = {F: 'Afectación Fuerza Pública', T: 'Terrorismo', M: 'Masacres'};
// Nombres cortos para el selector de temas del celular
const NTEMA_C = {F: 'Afectación F. Pública', T: 'Terrorismo', M: 'Masacres'};
const TIT_UN = {F: 'Afectados Fuerza Pública', T: 'Eventos de terrorismo', M: 'Víctimas de masacres'};
// Campo del departamento con cada tema (cada vista por tema, kpi.fn_terrorismo_tema v6.0, llena solo el del tema del listado; los otros van en null)
const CAMPO_DEP = {F: 'fuerza_publica', T: 'terrorismo', M: 'masacres'};

// Desglose de un territorio: afectación a la Fuerza Pública, terrorismo y masacres (omite lo que está en cero)
const desglose = x => [x.fuerza_publica > 0 ? `AFP ${fm0(x.fuerza_publica)}` : '', x.terrorismo > 0 ? `Ter ${fm0(x.terrorismo)}` : '', x.masacres > 0 ? `Mcre ${fm0(x.masacres)}` : ''].filter(Boolean).join(' · ');

// ---------- 3. Dptos: resumen, ventana móvil por tema y municipios ----------
// Resumen de un departamento (último mes del tema): la cantidad real del tema elegido y debajo el % que representa del total nacional del tema en el mes
const FICHAS_DEP = [{c: 'F', f: 'fuerza_publica', l: 'Afectación F. Pública', u: 'afectados'}, {c: 'T', f: 'terrorismo', l: 'Terrorismo', u: 'eventos'}, {c: 'M', f: 'masacres', l: 'Masacres', u: 'víctimas'}];
const resumenDep = (x, D) => { const it = (((D.dimensiones || {}).componentes || {}).items || []),
    pc = (v, cod) => { const t = it.find(i => i.codigo === cod), tot = t && t.cantidad, p = tot > 0 ? 100 * (v || 0) / tot : null; return p == null ? '' : `${fmt(p, p < 1 ? 2 : 1)} %`; },
    fs = FICHAS_DEP.filter(t => x[t.f] != null);   // el JSON por tema trae solo la cifra del tema del listado (las otras, null): una sola ficha, con el mes de ese tema
  return {kick: '', ttl: fs.length === 1 ? `${x.nombre} - ${perTema(D, fs[0].c).mes_nombre}` : x.nombre, big: null,   // sin cifra grande: solo la ficha del tema
    cel: fs.map(t => ({l: t.l, v: fm0(x[t.f] || 0), u: t.u, p: pc(x[t.f], t.c)})),
    src: 'Debajo de la cifra: % del total nacional de ese tema en el mes. En municipios: % del total del departamento en ese tema.'}; };

// Ventana móvil por tema (Dptos): tres gráficas independientes, cada una con su unidad y su propia escala real.
// Los temas vienen en item.serie_anios[].temas en este orden: afectación, terrorismo, masacres (el listado por tema solo llena el suyo)
const TEMAS_TRIM = [{j: 0, c: 'F'}, {j: 1, c: 'T'}, {j: 2, c: 'M'}];
const temasDe = x => TEMAS_TRIM.filter(({c}) => x[CAMPO_DEP[c]] != null);   // el JSON por tema trae un solo tema por departamento (las otras cifras, null)
const graficasDep = x => { const sa = x.serie_anios || [];
  return temasDe(x).map(({j, c}) => {
    const datos = sa.map((p, i) => { const v = ((p.temas || [])[j] || {}).valor || 0, pv = i ? ((sa[i - 1].temas || [])[j] || {}).valor : null;
      return {mes: p.mes, rango: p.mes, anio: p.anio, valor: v, valor_hace_12: pv, var_anual_pct: pv > 0 ? +((v - pv) / pv * 100).toFixed(2) : null}; });
    return {lbl: NTEMA[c], titulo: NTEMA[c], sub: UN_T[c], datos, ov: {alto: 128, compacto: true}}; }); };
const tituloTresTrim = x => { const sa = x.serie_anios || [], f = sa[0], l = sa[sa.length - 1], mm = String(f ? f.mes : '').replace(/\s+\d{2}\b/g, '');
  return [x.nombre, 'Ventana móvil, por año'].filter(Boolean).join(' · ') + '\n' + [mm, f && l ? `${f.anio}–${l.anio}` : ''].filter(Boolean).join(' · '); };   // dos líneas: departamento + nombre del bloque / rango de meses + años
const LEY_TRIM = '<span class="up">●</span> por encima del mismo periodo del año anterior &nbsp; <span class="dn">●</span> por debajo';

// Municipios de un departamento (Dptos > mes): cantidad real de cada tema y, al lado, su % respecto al total del departamento en ese tema (sin barra)
const hijosDep = x => { const T = {F: x.fuerza_publica || 0, T: x.terrorismo || 0, M: x.masacres || 0},
    pc = (v, t) => { const p = t > 0 ? 100 * v / t : null; return p == null ? '' : `${fmt(p, p < 1 ? 2 : 1)} %`; },
    out = [...(x.municipios || [])].filter(m => m.cantidad > 0).sort((a, b) => b.cantidad - a.cantidad).map(m => ({nombre: m.nombre, valTxt: '', delta: 0, sub: '', w: 0,
      chips: [m.fuerza_publica > 0 ? {l: 'AFP', v: fm0(m.fuerza_publica), p: pc(m.fuerza_publica, T.F)} : null,
              m.terrorismo > 0 ? {l: 'Ter', v: fm0(m.terrorismo), p: pc(m.terrorismo, T.T)} : null,
              m.masacres > 0 ? {l: 'Mcre', v: fm0(m.masacres), p: pc(m.masacres, T.M)} : null].filter(Boolean)}));
  out.total = out.length; return out; };

// ---------- 4. Por tema: hijos del tema y departamentos del tema ----------
// Hijos de un tema (armas y medios / departamentos de masacres / acciones): cantidad real; a la derecha su peso dentro del tema; debajo, el cambio frente al mismo mes del año anterior
const hijosComp = x => { const hs = [...(x.hijos || [])].sort((a, b) => b.cantidad - a.cantidad), mx = Math.max(...hs.map(h => h.participacion_pct || 0), .01);
  return hs.map(h => ({nombre: h.nombre, valTxt: fm0(h.cantidad), delta: 0,
    det: h.var_anual_pct == null ? '' : `${pct(h.var_anual_pct, 1)} vs. hace un año`,
    sub: `${fmt(h.participacion_pct, 1)} %`, w: 100 * (h.participacion_pct || 0) / mx})); };
// Cada tema trae su listado de departamentos (dimensiones.departamentos.por_tema[tema].items, solo con las cifras de ese tema)
const depItems = (D, cod) => (((D.dimensiones.departamentos || {}).por_tema || {})[cod] || {}).items || [];
// Departamentos de un tema (Por tema > mes): cantidad real y % de aporte al total nacional del tema, de mayor a menor
const deptosTema = (x, D) => { const c = CAMPO_DEP[x.codigo], tot = x.cantidad;
  const hs = depItems(D, x.codigo).filter(h => h[c] > 0).sort((a, b) => b[c] - a[c]), mx = hs.length ? hs[0][c] : 1;
  return hs.map(h => { const p = tot > 0 ? 100 * h[c] / tot : null;
    return {nombre: h.nombre, valTxt: fm0(h[c]), delta: 0, det: '', sub: p == null ? '' : `${fmt(p, p < 1 ? 2 : 1)} %`, w: 100 * h[c] / mx}; }); };

// ---------- 5. Campos comunes de las dimensiones y listado de Dptos ----------
const base = k => ({
  k, medida: () => 'Hechos del mes', ref: () => '',
  nom: x => x.nombre, val: x => x.cantidad, valTxt: x => fm0(x.cantidad), vr: x => x.var_anual_pct,
  opt: x => `${fm0(x.cantidad)} · ${x.nombre}`,
  ord: (a, b) => a.puesto_cantidad - b.puesto_cantidad, serie: x => x.serie_12m, top: false
});
// Listado de Dptos (POR TEMA, con el selector de tema de la vista): ordenado por la participación del departamento en ese tema en los últimos 5 meses
// (JSON: participacion_ventana_pct = su % del tema sobre Colombia). El detalle (cantidades, municipios) sigue siendo del último mes
const pvDep = x => x.participacion_ventana_pct;
const pctDep = x => { const n = pvDep(x); return `${fmt(n, n != null && n < 1 ? 2 : 1)} %`; };
const TN_DEP = {F: 'afectación a la Fuerza Pública', T: 'terrorismo', M: 'masacres'};
const medidaDep = (D, t) => { const vt = (((D.dimensiones.departamentos || {}).por_tema || {})[t] || {}).ventana;
  return vt && vt.etiqueta ? `Últimos ${vt.meses} meses · ${vt.etiqueta} · % de participación en ${TN_DEP[t]}` : ''; };
// Fila de un departamento (Dptos): secuencial, nombre y % de participación total (sin barra)
const filaDep = x => ({solo: true, valTxt: pctDep(x)});

// ---------- 6. Textos de la trayectoria temporal de "Panorama" y "Por tema" ----------
const unTxt = x => und(x);
const anioDe = p => { if (!p) return null; if (p.anio) return +p.anio; const m = /(\d{2})\s*$/.exec(String(p.rango || p.mes || '')); return m ? 2000 + +m[1] : null; };
// Ventana móvil: mismos 5 meses (p. ej. Jun–Oct) en cada año
const tituloTrim = (D, s) => { const sa = s.d.serie_anios || [], f = sa[0], l = sa[sa.length - 1], a0 = anioDe(f), a1 = anioDe(l),
  mm = String((l && (l.rango || l.mes)) || '').replace(/\s+\d{2}\b/g, '');
  return [NTEMA[s.d.codigo] || s.d.nombre, ['Ventana móvil, por año', mm, a0 && a1 ? `${a0}–${a1}` : '', unTxt(s.d)].filter(Boolean).join(' · ')]; };

// Meses anteriores (Por tema, bajo la cifra grande): los 4 meses previos al último, cada uno con su cantidad y su variación frente al mes inmediatamente anterior a él
const abrMes = m => { const s = String(m || '').trim(); return s ? s.charAt(0).toUpperCase() + s.slice(1, 3).toLowerCase() : ''; };
const mesesPrevios = (d, n = 4) => { const s = (d.serie_12m || []).filter(p => p.valor != null), out = [];
  for (let i = s.length - 2; i >= Math.max(1, s.length - 1 - n); i--) { const p = s[i], a = s[i - 1], v = a && a.valor > 0 ? (p.valor - a.valor) / a.valor * 100 : null;
    out.push(`<div class="tm-pr"><span class="tm-m">${esc(abrMes(p.mes))}</span><b>${natTxt(p.valor, d)}</b><span class="tm-v ${cls(v)}">${v == null ? '—' : `${flecha(v)} ${pct(v, 1)}`}</span></div>`); }
  return out.length ? `<div class="tm-prev"><div class="tm-pt">Meses anteriores · vs. mes inmediatamente anterior</div>${out.join('')}</div>` : ''; };
// Mismo mes por año (Por tema): el último mes cargado (p. ej. Octubre) y los 4 años anteriores (serie_mismo_mes del JSON)
const tituloMismoMes = (D, s) => { const m = s.d.serie_mismo_mes || [], f = m[0], l = m[m.length - 1];
  return [NTEMA[s.d.codigo] || s.d.nombre, ['Mismo mes por año', perTema(D, s.d.codigo).mes_nombre, f && l ? `${f.anio}–${l.anio}` : '', unTxt(s.d)].filter(Boolean).join(' · ')]; };

// ---------- 7. Foco del mes (Por tema): cifra del mes, vs. mes anterior (últimos 2 puntos de serie_12m) y vs. mismo mes del año anterior (dato interanual del JSON) ----------
const focoTema = (x, D) => {
  const s = (x.serie_12m || []).filter(p => p.valor != null), u = s[s.length - 1], p0 = s[s.length - 2], per = perTema(D, x.codigo), mes = per.mes_nombre || (u ? u.mes : ''),
    anio = per.anio || (u && u.anio) || '';
  const vMes = u && p0 && p0.valor > 0 ? (u.valor - p0.valor) / p0.valor * 100 : null,
    lMes = p0 ? `vs. ${abrMes(p0.mes)} ${p0.anio || ''}`.trim() + ` (${natTxt(p0.valor, x)})` : 'vs. mes anterior',
    lAnio = `vs. ${abrMes(u ? u.mes : mes)} ${anio ? anio - 1 : ''}`.trim() + (x.cantidad_hace_12 != null ? ` (${natTxt(x.cantidad_hace_12, x)})` : '');
  const tema = NTEMA[x.codigo] || x.nombre, tit = `${mes} - ${tema}`;
  return {kick: mes, kc: tit, ttl: tit, dv: vMes == null || !p0 ? null : {v: vMes, l: abrMes(p0.mes)},   // dv: variación de la cifra grande frente al mes inmediatamente anterior (al lado del número)
    big: fm0(x.cantidad), unit: und(x),
    filas: (vMes == null ? celda(lMes, '—') : vp(lMes, vMes, pct(vMes, 1)))
      + (x.var_anual_pct == null ? celda(lAnio, '—') : vp(lAnio, x.var_anual_pct, pct(x.var_anual_pct, 1))),
    src: `${per.etiqueta} · Fuente: ${String((D.fuentes_temas || {})[x.codigo] || D.fuente).replace(/\s*\(.*\)\s*$/, '')}`};   // una sola línea (sin los códigos de los datasets)
};

// ---------- 8. Configuración del motor ----------
AV.init({
  ind: 'terrorismo', title: 'Terrorismo', docTitle: 'Terrorismo',
  vista0: 'gral', tabMes: 'comp', sinTotal: true, vistaBarra: true,   // tabMes: la pestaña "Por tema" toma el nombre del último mes cargado (p. ej. Octubre) o, si los temas difieren, el rango (Oct–Nov)
  etqTemas: {F: 'Fuerza P.', T: 'Eventos', M: 'Masacres'},   // título del header con el mes de cada tema cuando difieren (p. ej. "Terrorismo - Fuerza P. Oct · Eventos Nov · Masacres Nov")
    // sin índice: no hay ficha Total; se abre en Panorama (resumen de los 3 temas); "Por tema" = detalle del mes de cada tema
  pmov: {meses: 5, card: 'Ventana móvil', ant: 'mismo periodo del año anterior'},   // ventana móvil (los últimos 5 meses, p. ej. Jun–Oct) de cada año; igual a cfg.ven_n del SQL
  deltaMes: () => null,   // sin índice no hay flecha de variación mensual en el título
  // Panorama (cfg.panorama): botones de tema + ventana móvil por año + últimos 12 meses (izquierda); tendencia de 5 meses (derecha). Todo sigue al botón elegido.
  // El hallazgo del panel derecho sale de D.hallazgos (grupo 'panorama', variable = código del tema; vista v5.3): la lectura de las tendencias anuales de ese tema. Si el tema no trae, el panel muestra solo título, tendencia y fuente.
  // cfg.general ya no dibuja una vista: solo aporta la configuración de la tendencia y de las unidades.
  // tendencia: 3 tarjetas con la misma lógica del index (pendiente de Theil-Sen de los últimos 5 meses, en % por mes); en terrorismo menos es mejora (verde) y más deterioro (rojo)
  panorama: {dim: 'comp', orden: ['F', 'T', 'M'],
    btn: NCORTO,
    graficas: [
      {lbl: 'Ventana móvil', titulo: tituloTrim, datos: d => d.serie_anios, anual: true, ov: {alto: 190}},   // serie_anios: los 5 meses que terminan en el último mes, por año
      {lbl: 'Últimos 12 meses', titulo: (D, s) => [NTEMA[s.d.codigo] || s.d.nombre, `Últimos 12 meses · ${unTxt(s.d)}`], datos: d => d.serie_12m, ov: {alto: 190}}],
    nota: (d, D) => `Fuente: ${esc(String(D.fuente).replace(/\s*\(.*\)\s*$/, '').replace(/\s*[-–]\s*Mindefensa\s*$/i, ''))}`},
  general: {dim: 'comp', orden: ['F', 'T', 'M'], escalaPropia: true,
    tendencia: {n: 5, decPend: 1, bajaEsBuena: true},
    graf: 'Hechos por tema: ventana móvil, por año',
    card: x => ({nom: NTEMA[x.codigo] || x.nombre,
      sub: {F: 'Afectados', T: 'Eventos', M: 'Víctimas'}[x.codigo] || cap(und(x)),
      big: fm0(x.cantidad), unit: cap(und(x))}),
    serie: x => ({nombre: NCORTO[x.codigo] || x.nombre, unidad: und(x), dec: 0}),
    refHero: D => `Tendencia: cambio mensual promedio de los últimos 5 meses, en % por mes respecto a su promedio (pendiente de Theil-Sen). Rojo si sube, verde si baja. Unidades: terrorismo en eventos, masacres en víctimas, Fuerza Pública en afectados. Toca un tema para ver su detalle.`},
  g: {dec: () => 0, unit: (ctx, D, s) => ' ' + ((s && s.d && und(s.d)) || 'hechos'), vd: 1, vs: ' %', vf: 'var_anual_pct', useBanda: false,
    ley: '<span class="up">●</span> por encima del mismo mes del año anterior &nbsp; <span class="dn">●</span> por debajo', nulo: () => '', calcMM: false,
    por: {dep: {barras: true},   // Dptos: barras verticales por ventana móvil (una gráfica por tema)
          comp: {barras: true}}},   // Temas: la gráfica de ventana móvil también son barras
  tit: {ent: () => 'Hechos por mes: últimos 12 meses'},
  // No hay indicador principal: todos los destacados se muestran, incluido el panorama (v5.3, bloque 'conjunto', como en narcotráfico).
  // Solo se excluye el panorama de bloque 'panorama' (vista con cfg.h_panorama = false), que repite una tarjeta de Destacados
  esNac: x => x.bloque === 'panorama',
  esVarMes: () => false,
  dims: {
    comp: {...base('componentes'), una: 'Tema', plural: 'Temas', ning: 'Ningún tema', titulo: 'Tema', kick: 'Tema',
      medida: () => '',
      orden: ['F', 'T', 'M'],   // orden del selector: 1 Afectación Fuerza Pública, 2 Terrorismo, 3 Masacres
      nom: x => NTEMA[x.codigo] || x.nombre,
      nomCorto: x => NTEMA_C[x.codigo] || NTEMA[x.codigo] || x.nombre,   // selector desplegable (celular)
      valTxt: x => natTxt(x.cantidad, x),
      val: x => Math.abs(x.var_anual_pct || 0),
      // Panel derecho = selector de tema con su tendencia (Theil-Sen, 5 meses; misma lógica de General) y su unidad
      focoLimpio: true,   // foco del mes: título "Mes - Tema", cifra a la izquierda y comparativas enfrente
      selLimpio: true,    // cápsulas simples: título, y debajo rango + tendencia (sin número ni unidad)
      selNota: D => `Tendencia: cambio mensual promedio de los últimos 5 meses, en % por mes respecto a su promedio (pendiente de Theil-Sen). Rojo si sube, verde si baja. Toca un tema para ver el foco de ${mesUnico(D) ? esc(D.periodo.mes_nombre) : 'su último mes (' + esc(Object.entries(NCORTO).filter(([c]) => D.periodo_temas[c]).map(([c, l]) => `${l} ${abrMes(perTema(D, c).mes_nombre)}`).join(' · ')) + ')'} y su trayectoria.`,
      // Columna izquierda: foco del mes (+ hijos del tema) y trayectoria temporal
      foco: focoTema,
      graficas: [
        {lbl: 'Ventana móvil', titulo: tituloTrim, datos: d => d.serie_anios, anual: true, ov: {alto: 215}},
        {lbl: 'Últimos 12 meses', titulo: (D, s) => [NTEMA[s.d.codigo] || s.d.nombre, `Últimos 12 meses · ${unTxt(s.d)}`], datos: d => d.serie_12m, ov: {alto: 190}}
      ],
      // Por tema (el mes): botones de tema + mismo mes por año + departamentos (izquierda) y cifra del mes con los meses anteriores (derecha); sin Trayectoria
      fxMes: {prev: d => mesesPrevios(d), graf: {lbl: 'Mismo mes por año', titulo: tituloMismoMes, datos: d => d.serie_mismo_mes, mm: true, ov: {alto: 190, vf: 'var_anual_pct', vd: 1, vs: ' %'}}},   // línea con un punto por año (el último, hueco); bajo cada año, el cambio % frente al año anterior
      fxTop: 1, fxTray: 0, fxTrayLbl: 'Trayectoria',   // botones principales: [Trayectoria | <Mes>]. Trayectoria = 12 meses arriba + ventana móvil debajo; <Mes> = resumen del mes + departamentos
      hijos: {label: x => x.hijos_titulo || 'Detalle', get: hijosComp,
        titulo: x => x.hijos_titulo || 'Detalle',
        nota: (d, D) => `Cantidad real del mes en cada categoría de ${esc(d.nombre.toLowerCase())}. A la derecha, su peso dentro del total (la barra muestra ese mismo peso); debajo, el cambio frente al mismo mes del año anterior.`},
      // Departamentos del mes para el tema elegido: cantidad real y % de aporte al total nacional del tema
      fxDep: {label: 'Departamentos', titulo: 'Departamentos', get: deptosTema, rank: true, unidad: x => cap(und(x)), subCab: '% del total', conteo: false,
        nota: (d, D) => `Cantidad real por departamento (${esc(und(d))}) y, debajo, su % de aporte al total nacional de ${esc(d.nombre.toLowerCase())} del mes. La barra muestra la cantidad relativa al mayor.`}},
    // Departamentos y municipios: cifra real del mes por tema, % del total nacional y municipios; sin comparación con el año anterior en el listado
    // Vista en bloques (dim.tres): resumen del departamento + municipios con scroll arriba, y tres gráficas de ventana móvil (una por tema) debajo; selector a la derecha
    dep: {...base('departamentos'), selDer: true, porTema: {lista: [{c: 'F', l: 'Afectación F. Pública'}, {c: 'T', l: 'Terrorismo'}, {c: 'M', l: 'Masacres'}], def: 'T'},   // un listado por tema; abre en terrorismo (el hero)
      fila: filaDep, vr: () => null, medida: (D, t) => medidaDep(D, t), ref: () => '',
      // Orden por % de participación en el tema de la ventana (mayor a menor); no se listan los departamentos sin participación en el tema
      filtro: x => pvDep(x) != null, ord: (a, b) => pvDep(b) - pvDep(a) || a.puesto_cantidad - b.puesto_cantidad,
      valTxt: x => pctDep(x), opt: x => `${pctDep(x)} · ${x.nombre}`, sub: x => desglose(x), una: 'Departamento', plural: 'Departamentos', ning: 'Ningún departamento', titulo: 'Por departamento', kick: 'Aporte por departamento',
      tres: {resumen: resumenDep, graficas: graficasDep, titulo: tituloTresTrim, ley: LEY_TRIM, lbl: 'Ventana móvil',
        tabs: {tray: 'Trayectoria', mes: (D, t) => perTema(D, t).mes_nombre}},   // botones [Trayectoria | <mes del tema elegido>] sobre el selector: el mes = ficha + municipios; Trayectoria = las gráficas
      hijos: {label: 'Municipios', get: hijosDep, nota: ''}}
  }
});

};

/* ===================== PÁGINA: crimen ===================== */
PAGINAS.crimen = function () {
/* ===================== 2. CONFIGURACIÓN ===================== */
const {fmt, sg, cls, flecha, vp, esc} = AV;
// En crimen subir es lo malo (gris) y bajar lo bueno (ámbar): son los colores por defecto de shell.css para las páginas de detalle
const fm0 = n => fmt(n, 0);
const pct = (v, d = 2) => v == null ? '—' : sg(v, d) + ' %';
const celda = (l, t, c = '') => `<div><span class="mute">${l}</span><b${c ? ` class="${c}"` : ''}>${t}</b></div>`;
const TOP_REF = 'Variación porcentual de los casos frente al mismo mes de hace un año; debajo, el cambio en número de casos. Toca un delito, departamento o ciudad para ver su detalle.';

// Panel de un delito, departamento o ciudad
const heroEnt = (x, ciu) => ({
  ttl: x.nombre, big: fm0(x.cantidad), unit: 'casos', com: x.comentario_popular,
  extra: ciu && x.departamento ? `Departamento: ${esc(x.departamento)}` : '',
  filas: vp('Vs. hace un año', x.var_anual_pct, pct(x.var_anual_pct))
    + celda('Hace un año', fm0(x.cantidad_hace_12))
    + celda('Diferencia en casos', `${flecha(x.diferencia)} ${sg(x.diferencia, 0)}`, cls(x.diferencia))
    + celda('Del total nacional', `${fmt(x.participacion_pct, 1)} %`)});

// Hijos de la entidad elegida (delito -> departamentos; departamento y ciudad -> delitos), ordenados por casos; la barra es su peso dentro de la entidad
const hijosGet = x => { const hs = [...(x.hijos || [])].sort((a, b) => b.cantidad - a.cantidad), mx = Math.max(...hs.map(h => h.participacion_pct || 0), .01);
  return hs.map(h => ({nombre: h.nombre, valTxt: fm0(h.cantidad), delta: h.var_anual_pct,
    sub: `${flecha(h.var_anual_pct)} ${h.var_anual_pct == null ? 'nuevo' : sg(h.var_anual_pct, 1) + ' %'}`, w: 100 * (h.participacion_pct || 0) / mx})); };
const hijos = label => ({label, get: hijosGet, nota: d => `Casos del mes; debajo, variación frente a hace un año. La barra muestra su peso dentro de ${esc(d.nombre)}.`});

// Campos comunes de delitos, departamentos y ciudades
const base = k => ({
  k, medida: 'Casos del mes', ref: D => (((D.dimensiones || {})[k] || {}).referencias || []).map(r => `${esc(r.nombre)}: ${sg(r.var_anual_pct)} % en casos`).join(' · '),
  nom: x => x.nombre, val: x => x.cantidad, valTxt: x => fm0(x.cantidad), vr: x => x.var_anual_pct,
  ord: (a, b) => a.puesto_cantidad - b.puesto_cantidad, serie: x => x.serie_12m,
  topSub: x => `${sg(x.diferencia, 0)} casos`, top: true, topRef: TOP_REF,
  topTxt: {upS: 'aumentó sus casos', dnS: 'redujo sus casos'},
  nuevos: {txt: x => `${fm0(x.cantidad)} casos`}
});

AV.init({
  estandar: true, vistaBarra: true,   // botones Trayectoria | Top ... en Total y disposición estándar de escritorio (como inflación)
  ind: 'crimen', title: 'Criminalidad', docTitle: 'Criminalidad', nacTitle: 'Índice de criminalidad',
  deltaMes: D => D.hero.var_mensual_pct,
  // El índice se grafica con 2 decimales; los casos de cada delito, departamento o ciudad con 0
  g: {dec: (d, ctx) => ctx === 'ent' ? 0 : 2, unit: ctx => ctx === 'ent' ? ' casos' : '', vd: 1, vs: ' %', vf: 'var_anual_pct', nulo: 'nuevo', calcMM: false, mmNota: 'Cifra sobre cada punto: índice del mes · debajo del año: variación frente al mismo mes del año anterior',
    por: {nac: {alto: 190}, tem: {alto: 190}, dep: {alto: 190}, ciu: {alto: 190}}},   // gráficas más bajas, como en inflación
  prevTitle: 'Índice anterior · vs. hace un año',
  tit: {ent: 'Casos por mes: últimos 12 meses'},
  // El índice nacional no va en Destacados (ya está en el panel)
  esNac: x => /(^|_)nac(ional)?($|_)/i.test(x.tipo || '') || /^\s*[ií]ndice de criminalidad/i.test(x.titulo || ''),
  esVarMes: x => /(variacion|var)_(del_)?(mes|mensual)|^mensual$/i.test(x.tipo || '') || /^\s*variaci[oó]n\s+(del\s+)?mes\b/i.test(x.titulo || ''),
  nac: D => { const h = D.hero; return {ttl: 'Índice de criminalidad', big: fmt(h.indice), com: h.comentario_popular,
    extra: h.indice_hace_12 != null ? `Índice hace un año: ${fmt(h.indice_hace_12)}` : '',
    filas: vp('Vs. hace un año', h.var_anual_pct, pct(h.var_anual_pct)) + vp('Vs. mes anterior', h.var_mensual_pct, pct(h.var_mensual_pct))
      + celda('Casos del mes', fm0(h.casos)) + celda('Casos hace un año', fm0(h.casos_hace_12))}; },
  dims: {
    tem: {...base('tematicas'), una: 'Delito', plural: 'Delitos', ning: 'Ningún delito', titulo: 'Por delito', kick: 'Casos por delito',
      hero: x => heroEnt(x, false), hijos: hijos('Departamentos')},
    dep: {...base('departamentos'), topLbl: 'Dptos', una: 'Departamento', plural: 'Departamentos', ning: 'Ningún departamento', titulo: 'Por departamento', kick: 'Casos por departamento',
      hero: x => heroEnt(x, false), hijos: hijos('Delitos')},
    ciu: {...base('ciudades'), una: 'Ciudad', plural: 'Ciudades', ning: 'Ninguna ciudad', titulo: 'Por ciudad', kick: 'Casos por ciudad',
      sub: x => x.departamento, hero: x => heroEnt(x, true), hijos: hijos('Delitos')}
  }
});

};

/* ===================== PÁGINA: desempleo ===================== */
PAGINAS.desempleo = function () {
/* ===================== 2. CONFIGURACIÓN ===================== */
const {fmt, sg, cls, flecha, vp, esc} = AV;
const pers = m => m == null ? '—' : Math.round(m * 1000).toLocaleString('es-CO');
const persSg = m => m == null ? '—' : (m > 0 ? '+' : m < 0 ? '−' : '') + pers(Math.abs(m));
const COL_M = '#f2b01e', COL_H = '#2f6fd6';
const colSexo = n => /muj/i.test(n) ? COL_M : COL_H;
// Sexo (celular): tabla única con la tasa y las medidas de cada sexo en columnas
function sexTabla(items) {
  const c = (v, t) => `<td class="${cls(v)}">${flecha(v)} ${t}</td>`;
  const fila = (l, f) => `<tr><th scope="row">${l}</th>${items.map(f).join('')}</tr>`;
  return `<table class="sxt">
    <colgroup><col class="c0"><col><col></colgroup>
    <thead><tr><th></th>${items.map(x => `<th scope="col" style="--c:${colSexo(x.sexo)}"><i></i>${esc(x.sexo)}</th>`).join('')}</tr></thead>
    <tbody>
      <tr class="rt"><th scope="row">Tasa de desempleo</th>${items.map(x => `<td>${fmt(x.tasa_desempleo, 1)}<span>%</span></td>`).join('')}</tr>
      ${fila('Personas desocupadas', x => `<td>${pers(x.desocupados_miles)}</td>`)}
      ${fila('Vs. mes anterior', x => c(x.cambio_mes_pp, sg(x.cambio_mes_pp)))}
      ${fila('Vs. hace un año', x => c(x.var_anual_pp, sg(x.var_anual_pp)))}
      ${fila('Personas vs. hace un año', x => c(x.desocupados_var_anual_miles, persSg(x.desocupados_var_anual_miles)))}
      ${fila('Participación (TGP)', x => `<td>${fmt(x.tgp, 1)} %</td>`)}
      ${fila('Ocupación', x => `<td>${fmt(x.tasa_ocup, 1)} %</td>`)}
      ${fila('Subempleo', x => `<td>${fmt(x.subempleo, 1)} %</td>`)}
    </tbody></table>`;
}

// Dos series en una misma escala: mujeres (amarillo) y hombres (azul)
function graficaSexo(items) {
  const S = items.map(x => ({n: x.sexo, c: colSexo(x.sexo), d: x.serie_12m || []}));
  const N = Math.min(...S.map(k => k.d.length));
  if (S.length < 2 || N < 2) return '<p class="mute">Sin datos suficientes.</p>';
  const mob = matchMedia('(max-width:600px)').matches;
  const W = 440, H = mob ? 400 : 290, L = 26, R = 26, T = 34, B = 34;
  const vs = S.flatMap(k => k.d.slice(0, N).map(p => p.valor)), mn = Math.min(...vs), mx = Math.max(...vs), pad = (mx - mn || 1) * .22;
  const x = i => L + i * (W - L - R) / (N - 1), y = v => T + (H - T - B) * (1 - (v - (mn - pad)) / (mx - mn + 2 * pad));
  const media = k => k.d.slice(0, N).reduce((a, p) => a + p.valor, 0) / N;
  const halo = 'paint-order:stroke;stroke:#fff;stroke-width:4px;stroke-linejoin:round';
  let lines = '', pts = '', lab = '';
  S.forEach((k, j) => {
    const o = S[1 - j], alta = media(k) >= media(o);
    lines += `<polyline fill="none" stroke="${k.c}" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" points="${k.d.slice(0, N).map((p, i) => `${x(i)},${y(p.valor)}`).join(' ')}"/>`;
    k.d.slice(0, N).forEach((p, i) => {
      const ult = i === N - 1, v = p.valor, a = k.d[i - 1] && k.d[i - 1].valor, b = k.d[i + 1] && k.d[i + 1].valor;
      pts += `<circle cx="${x(i)}" cy="${y(v)}" r="${ult ? 7 : 4.5}" fill="${ult ? '#fff' : k.c}" stroke="${ult ? k.c : '#fff'}" stroke-width="${ult ? 3.5 : 1.5}"/>`;
      if (i === 0 || ult || v === mx || v === mn || (v === Math.max(...k.d.slice(0, N).map(q => q.valor))) || (v === Math.min(...k.d.slice(0, N).map(q => q.valor)))) {
        let arriba = alta;
        if (a != null && b != null) { if (v >= a && v >= b) arriba = true; else if (v <= a && v <= b) arriba = false; }
        const dy = y(o.d[i].valor) - y(v);            // >0: la otra serie queda debajo
        if (arriba && dy < 0 && -dy < 32) arriba = false;
        if (!arriba && dy > 0 && dy < 32) arriba = true;
        lab += `<text class="v" style="${halo}" x="${x(i)}" y="${y(v) + (arriba ? -12 : 23)}" text-anchor="${i === 0 ? 'start' : ult ? 'end' : 'middle'}">${fmt(v, 1)}</text>`;
      }
    });
  });
  // Brecha (mujeres menos hombres): conector vertical en el primer mes, el último, la mayor y la menor
  const M = S.find(k => /muj/i.test(k.n)) || S[0], Hh = S.find(k => k !== M);
  const br = Array.from({length: N}, (_, i) => M.d[i].valor - Hh.d[i].valor);
  const idx = [...new Set([0, br.indexOf(Math.max(...br)), br.indexOf(Math.min(...br)), N - 1])].sort((a, b) => a - b);
  let con = '';
  idx.forEach(i => {
    const y1 = y(M.d[i].valor), y2 = y(Hh.d[i].valor), xm = x(i), ult = i === N - 1;
    con += `<line x1="${xm}" y1="${y1}" x2="${xm}" y2="${y2}" stroke="var(--mute)" stroke-width="2" stroke-dasharray="4 4"/>`;
    lab += `<text class="v" style="${halo};font-size:14px" x="${xm + (ult ? -9 : 9)}" y="${(y1 + y2) / 2 + 5}" text-anchor="${ult ? 'end' : 'start'}">${fmt(br[i], 1)} pp</text>`;
  });
  lines = con + lines;
  S[0].d.slice(0, N).forEach((p, i) => { lab += `<text style="font-size:${mob ? 12 : 13}px" x="${x(i)}" y="${H - 8}" text-anchor="middle">${esc(p.mes)}</text>`; });
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Tasa de desempleo de mujeres y hombres, últimos 12 meses">${lines}${pts}${lab}</svg>`;
}


// Vista Sexo: carrusel Mujeres y hombres → Últimos 12 meses (con brecha) → Brecha de género
function vistaSexo(D) {
  const dim = D.dimensiones, per = D.periodo, br = dim.sexo.brecha, pp = (l, x) => `<div><span>${l}</span><b class="${cls(x)}">${flecha(x)} ${sg(x)}</b></div>`;
  $('#app').innerHTML = `
  <div class="top g sexo sexo2" id="top">
    <div class="cnav" id="cnav"></div>
    <div class="carw"><div class="car">
      <section class="card sxc" data-lbl="Mujeres y hombres" aria-label="Por sexo">
        <div class="sx">${dim.sexo.items.map(x => `
          <div class="pn" style="--c:${colSexo(x.sexo)}">
            <div><div class="n"><i></i>${esc(x.sexo)}</div><div class="t">${fmt(x.tasa_desempleo, 1)}<span>%</span></div><div class="ds">${pers(x.desocupados_miles)} personas desocupadas</div></div>
            <div class="pv">${pp('Vs. mes anterior', x.cambio_mes_pp)}${pp('Vs. hace un año', x.var_anual_pp)}
              <div><span>Personas vs. hace un año</span><b class="${cls(x.desocupados_var_anual_miles)}">${flecha(x.desocupados_var_anual_miles)} ${persSg(x.desocupados_var_anual_miles)}</b></div>
              <div><span>Participación (TGP)</span><b>${fmt(x.tgp, 1)} %</b></div><div><span>Ocupación</span><b>${fmt(x.tasa_ocup, 1)} %</b></div><div><span>Subempleo</span><b>${fmt(x.subempleo, 1)} %</b></div>
            </div>
          </div>`).join('')}</div>
        ${sexTabla(dim.sexo.items)}
        <p class="ref">Variaciones en puntos porcentuales (pp), salvo las de personas. ${esc(per.etiqueta)} · Fuente: ${esc(D.fuente)}</p>
      </section>
      <section class="card cg" data-lbl="Últimos 12 meses" aria-label="Serie por sexo">
        <div class="head"><h2>Mujeres y hombres: últimos 12 meses</h2>
          <div class="leg">${dim.sexo.items.map(x => `<span style="--c:${colSexo(x.sexo)}"><i></i>${esc(x.sexo)}</span>`).join('')}<span class="br"><i></i>Brecha</span></div></div>
        <div id="chart">${graficaSexo(dim.sexo.items)}</div>
      </section>${br ? `
      <section class="card hero" data-lbl="Brecha de género" aria-label="Brecha de género">
        <div class="ttl">Brecha de género</div>
        <div class="big">${fmt(br.brecha_pp, 1)}<span>pp</span></div>
        <div class="vars">${vp('Vs. hace un año', br.variacion_anual_brecha_pp, sg(br.variacion_anual_brecha_pp))}${vp('Vs. mes anterior', br.cambio_mes_pp, sg(br.cambio_mes_pp))}
          <div><span class="mute">Mujeres</span><b>${fmt(br.td_mujeres, 1)} %</b></div><div><span class="mute">Hombres</span><b>${fmt(br.td_hombres, 1)} %</b></div></div>
        <small class="mute src">${br.comentario_popular ? esc(br.comentario_popular) + '<br>' : ''}Mujeres menos hombres, en puntos porcentuales · ${esc(per.etiqueta)} · Fuente: ${esc(D.fuente)}</small>
      </section>` : ''}
    </div></div>
  </div>`;
}
const $ = s => document.querySelector(s);
AV.init({
  estandar: true, vistaBarra: true,   // botones Trayectoria | Top ... en Nacional y disposición estándar de escritorio (como inflación)
  ind: 'desempleo', title: 'Desempleo', docTitle: 'Desempleo', nacTitle: 'Nacional',
  deltaMes: D => D.hero.cambio_mes_pp,
  g: {dec: 1, unit: ' %', vf: 'var_anual_pp', vs: ' pp', calcMM: true,
    por: {nac: {alto: 190}, ciu: {alto: 190}}},   // gráficas más bajas, como en inflación
  prevTitle: 'Tasa de meses anteriores · vs. hace un año',
  nota: 'Variaciones en pp = puntos porcentuales',
  esNac: x => /(^|_)nac(ional)?($|_)/i.test(x.tipo || '') || /^\s*desempleo\s+nacional\b/i.test(x.titulo || ''),
  nac: D => { const h = D.hero; return {ttl: 'Desempleo nacional', big: fmt(h.tasa_desempleo, 1), unit: '%', com: h.comentario_popular,
    filas: vp('Vs. mes anterior', h.cambio_mes_pp, sg(h.cambio_mes_pp)) + vp('Vs. hace un año', h.var_anual_pp, sg(h.var_anual_pp))}; },
  custom: {sex: vistaSexo},
  dims: {
    ciu: {
      k: 'ciudades', una: 'Ciudad', plural: 'Ciudades', ning: 'Ninguna ciudad', titulo: 'Por ciudad', medida: 'Tasa de desempleo', kick: 'Desempleo por ciudad',
      ref: D => { const t = ((D.dimensiones.ciudades || {}).referencias || []).find(r => /23/.test(r.nombre)); return t ? `Referencia, ${esc(t.nombre)}: ${fmt(t.tasa_desempleo, 1)} % · ${pers(t.desocupados_miles)} personas.` : ''; },
      nom: x => x.ciudad, val: x => x.tasa_desempleo, valTxt: x => fmt(x.tasa_desempleo, 1) + ' %', vr: x => x.var_anual_pp,
      ord: (a, b) => a.puesto_tasa - b.puesto_tasa, serie: x => x.serie_12m, topSub: x => `hoy ${fmt(x.tasa_desempleo, 1)} %`, top: true,
      hero: (x, D) => ({ttl: x.ciudad, big: fmt(x.tasa_desempleo, 1), unit: '%', com: x.comentario_popular,
        src: `Trimestre móvil que termina en ${D.periodo.mes_nombre} ${D.periodo.anio} · Fuente: ${D.fuente}`,
        filas: `<div><span class="mute">Desocupados</span><b>${pers(x.desocupados_miles)}</b></div>`
          + vp('Vs. mes anterior', x.cambio_mes_pp, sg(x.cambio_mes_pp)) + vp('Vs. hace un año', x.var_anual_pp, sg(x.var_anual_pp))
          + vp('Personas vs. hace un año', x.desocupados_var_anual_miles, persSg(x.desocupados_var_anual_miles))}),
      // Datos que ya venían en el JSON y no se mostraban
      hijos: {label: 'Mercado laboral', rank: false, nota: 'Trimestre móvil que termina en el mes del periodo.',
        get: x => [['Participación (TGP)', x.tgp], ['Ocupación', x.tasa_ocup], ['Subempleo', x.subempleo]].filter(r => r[1] != null)
          .map(r => ({nombre: r[0], valTxt: fmt(r[1], 1) + ' %', w: Math.min(100, r[1])}))}
    }
  }
});

};

const pagina = PAGINAS[document.documentElement.dataset.pg];
if (pagina) pagina();

/* ===================== PUBLICIDAD (encabezado, igual que el inicio; lee ../ads.json) ===================== */
(function () {
  const wrap = document.getElementById('adWrap'), cont = document.getElementById('adA');
  if (!wrap || !cont) return;
  const MOVIL = '(max-width:600px), (max-width:1024px) and (orientation:portrait)', mq = matchMedia(MOVIL);
  // Las rutas de ads.json son relativas a la raíz del sitio; desde detalle/ hay que subir un nivel
  const ruta = u => !u || /^([a-z][a-z0-9+.-]*:|\/|#)/i.test(u) ? u : '../' + u;
  // Los videos e imágenes de los anuncios están en assets/img/ads/: se toma el nombre del archivo y se busca allí
  const media = u => !u || /^(https?:|data:|\/\/)/i.test(u) ? u : '../assets/img/ads/' + u.split('/').pop();
  const crear = a => {
    const src = media(mq.matches && a.mobile ? a.mobile : a.desktop);
    const video = /\.(mp4|webm)(\?|$)/i.test(src);
    const m = document.createElement(video ? 'video' : 'img');
    m.src = src;
    if (video) {
      m.autoplay = m.loop = m.muted = m.defaultMuted = m.playsInline = true;
      m.setAttribute('playsinline', '');
      m.setAttribute('aria-label', a.alt || 'Publicidad');
      m.addEventListener('canplay', () => { const p = m.play(); if (p) p.catch(() => {}); });
    } else m.alt = a.alt || 'Publicidad';
    if (!a.enlace) return m;
    const l = document.createElement('a');
    l.href = ruta(a.enlace);
    if (!/^mailto:/i.test(a.enlace)) l.target = '_blank';
    l.rel = 'sponsored noopener';
    l.appendChild(m);
    return l;
  };
  fetch(`../ads.json?v=${Date.now()}`, { cache: 'no-store' }).then(r => r.json()).then(cfg => {
    const a = cfg.anuncio || (cfg.espacio1 && cfg.espacio1[0]);
    if (!a || !a.desktop) { wrap.hidden = true; return; }
    const pintar = () => cont.replaceChildren(crear(a));
    pintar();
    mq.addEventListener('change', pintar);
  }).catch(e => console.error('Error publicidad:', e));
})();

/* Alinea el borde derecho del anuncio con el de las tarjetas (descuenta la barra de desplazamiento de #app) */
(function () {
  const wrap = document.getElementById('adWrap'), app = document.getElementById('app');
  if (!wrap || !app) return;
  const alinear = () => {
    const s = getComputedStyle(app);
    const fin = app.getBoundingClientRect().left + app.clientLeft + app.clientWidth - parseFloat(s.paddingRight);
    const margen = Math.max(0, document.documentElement.clientWidth - fin);
    const movil = matchMedia('(max-width:600px), (max-width:1024px) and (orientation:portrait)').matches;
    wrap.style.paddingRight = margen + 'px';
    // Bordes de las tarjetas, para alinear la barra de vistas bajo el header
    wrap.parentElement.style.setProperty('--fin', margen + 'px');
    wrap.parentElement.style.setProperty('--ini', app.getBoundingClientRect().left + app.clientLeft + parseFloat(s.paddingLeft) + 'px');
    wrap.style.flexBasis = (movil ? 242 : 468) + margen + 'px';
  };
  // El desplegable usa los mismos márgenes que #app, para que no se salga hacia la derecha
  const barra = () => {
    const b = document.getElementById('vddBar');
    if (!b) return;
    const s = getComputedStyle(app);
    b.style.maxWidth = 'none';
    b.style.paddingLeft = s.paddingLeft;
    b.style.paddingRight = parseFloat(s.paddingRight) + app.offsetWidth - app.clientWidth + 'px';
  };
  const todo = () => { alinear(); barra(); };
  new ResizeObserver(todo).observe(app);
  addEventListener('resize', todo);
  addEventListener('av:alinear', todo);
  alinear();
})();
