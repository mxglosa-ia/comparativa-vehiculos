(() => {
  'use strict';

  /* ---------- Utilidades ---------- */
  const ORDEN_MARCAS = ['Toyota', 'Honda', 'BYD', 'Chevrolet', 'Nissan', 'Geely', 'Chirey', 'Kia', 'Mazda', 'Volkswagen', 'MG'];
  const TIPOS = ['Autos', 'SUVs y crossovers', 'Pickups', 'Vans, minivans y comerciales', 'Deportivos', 'Electrificados', 'Otros'];
  const MOTORIZACIONES = ['Gasolina', 'Diésel', 'Híbrido', 'Híbrido enchufable', 'Eléctrico'];
  const MAX_COMPARAR = 4;
  const CLAVE = 'comparativa.seleccion';
  const CLAVE_FIN = 'comparativa.financiamiento';
  // Lista fija de equipamiento comparable: [{ titulo, items: [{ clave, etiqueta, criterio }] }]
  const EQUIPO = (Array.isArray(window.EQUIPO) ? window.EQUIPO : []).filter((g) => g && Array.isArray(g.items));
  const TOTAL_EQUIPO = EQUIPO.reduce((n, g) => n + g.items.length, 0);

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const urlOk = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : null);
  const esNum = (n) => typeof n === 'number' && Number.isFinite(n);
  const fNum = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 });
  const fMXN = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
  // «Mazda Mazda2» se lee mal: si el nombre del modelo ya empieza con la marca, no se repite.
  const conMarca = (m) => (m.nombre.toLowerCase().startsWith(m.marca.toLowerCase()) ? m.nombre : `${m.marca} ${m.nombre}`);
  const precio = (n) => (esNum(n) ? fMXN.format(n) : 'Precio no publicado');
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const fecha = (iso) => {
    const d = new Date(`${iso}T12:00:00`);
    return Number.isNaN(d.getTime()) ? esc(iso) : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  const SILUETA = '<span class="sin-img" aria-hidden="true"><svg viewBox="0 0 120 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 34h8m22 0h46m22 0h10V25c0-3-2-5-5-5l-17-3-12-10c-2-1-4-2-6-2H45c-3 0-5 1-7 3L28 18l-17 3c-3 1-5 3-5 6v7"/><circle cx="25" cy="35" r="8"/><circle cx="93" cy="35" r="8"/></svg></span>';
  const imagen = (m) => {
    const u = window.SIN_FOTOS ? null : urlOk(m.imagen);
    return u ? `<img src="${esc(u)}" alt="${esc(`${conMarca(m)} ${m.anio}`)}" loading="lazy" referrerpolicy="no-referrer">` : SILUETA;
  };

  // Agrupa los nombres de categoría de cada sitio oficial en tipos comunes para poder filtrar entre marcas.
  function tipoComun(categoria) {
    const c = norm(categoria);
    if (/pick/.test(c)) return 'Pickups';
    if (/suv|crossover|camioneta|todoterreno|4x4/.test(c)) return 'SUVs y crossovers';
    if (/\b(mini)?van(s)?\b|comercial|carga|trabajo|chasis|flotilla/.test(c)) return 'Vans, minivans y comerciales';
    if (/deportiv|performance|sport/.test(c)) return 'Deportivos';
    if (/sedan|auto|hatch|compact|coche|carro/.test(c)) return 'Autos';
    if (/electri|hibrid|energ|\bev\b|phev/.test(c)) return 'Electrificados';
    return 'Otros';
  }

  /* ---------- Datos ---------- */
  const posMarca = (n) => { const i = ORDEN_MARCAS.indexOf(n); return i < 0 ? 99 : i; };
  const MARCAS = (Array.isArray(window.CATALOGO) ? window.CATALOGO : []).slice().sort((a, b) => posMarca(a.marca) - posMarca(b.marca));
  const MODELOS = [];
  const POR_ID = new Map();

  // Texto en el que busca el catálogo: nombre del vehículo (con y sin la marca), versiones, categoría, tipo y motorización.
  // Se guarda también sin guiones ni espacios para que «cx5» encuentre «CX-5» y «tcross» encuentre «T-Cross».
  const compacto = (s) => norm(s).replace(/[^a-z0-9]/g, '');
  const COMO_SE_DICE = {
    'SUVs y crossovers': 'camioneta suv crossover', Pickups: 'camioneta pickup pick-up troca', 'Vans, minivans y comerciales': 'camioneta van minivan comercial',
    Autos: 'auto carro coche', Deportivos: 'deportivo auto carro coche',
  };
  const MOTOR_SE_DICE = { 'Eléctrico': 'electrico ev', 'Híbrido': 'hibrido', 'Híbrido enchufable': 'hibrido enchufable phev', 'Diésel': 'diesel', Gasolina: 'gasolina' };
  function textoBusqueda(b, m, versiones) {
    const tipo = TIPOS.includes(m.tipo) ? m.tipo : tipoComun(m.categoria);
    const motores = [...new Set(versiones.map((v) => v.specs.tipo_motorizacion).filter(Boolean))];
    const nombres = [b.marca, m.nombre, `${b.marca} ${m.nombre}`, ...versiones.map((v) => v.nombre)];
    const texto = norm([...nombres, m.anio, m.categoria, tipo, COMO_SE_DICE[tipo], ...motores.map((x) => MOTOR_SE_DICE[x] || x)].join(' '));
    return ` ${texto} ${texto.replace(/[-/(),.]+/g, ' ')} | ${nombres.map(compacto).join(' ')}`;
  }
  // Cada palabra escrita debe coincidir con el inicio de una palabra del vehículo («le» encuentra la versión LE, no «eléctrico»).
  const coincide = (busca, t) => busca.includes(` ${t}`) || (compacto(t).length > 1 && busca.includes(` ${compacto(t)}`));

  for (const b of MARCAS) {
    for (const m of b.modelos || []) {
      const versiones = (m.versiones || []).map((v) => ({ ...v, specs: v.specs || {} }));
      if (!versiones.length) versiones.push({ nombre: 'Versión única', precio: null, specs: {} });
      const precios = versiones.map((v) => v.precio).filter(esNum);
      const potencias = versiones.map((v) => v.specs.potencia_hp).filter(esNum);
      const mod = {
        ...m,
        versiones,
        marca: b.marca,
        sitio: b.sitio,
        capturado: b.capturado,
        buscadorNiv: b.buscador_niv || null,
        llamados: Array.isArray(m.llamados) ? m.llamados : [],
        tipo: TIPOS.includes(m.tipo) ? m.tipo : tipoComun(m.categoria),
        precioDesde: precios.length ? Math.min(...precios) : null,
        precioHasta: precios.length ? Math.max(...precios) : null,
        potMax: potencias.length ? Math.max(...potencias) : null,
        motorizaciones: [...new Set(versiones.map((v) => v.specs.tipo_motorizacion).filter(Boolean))],
        ordenCat: (b.categorias || []).indexOf(m.categoria),
        busca: textoBusqueda(b, m, versiones),
      };
      MODELOS.push(mod);
      POR_ID.set(String(m.id), mod);
    }
  }

  // Aviso de cuándo se revisaron los datos y cuándo toca la próxima actualización (data/_actualizacion.json).
  function avisoActualizacion() {
    const a = window.ACTUALIZACION;
    if (!a || !a.ultima || !a.proxima) return '';
    const hoy = new Date().toLocaleDateString('en-CA');
    return hoy > a.proxima
      ? `Datos revisados el ${fecha(a.ultima)}. La actualización prevista para el ${fecha(a.proxima)} está pendiente: precios y versiones pueden haber cambiado.`
      : `Datos revisados el ${fecha(a.ultima)} · Próxima actualización: ${fecha(a.proxima)}.`;
  }

  const ESPECIAL =' <span class="marca-esp" title="La marca no publica precio de lista para esta versión; este es el único precio que muestra su página.">precio especial</span>';
  const desdeEspecial = (m) => (m.versiones.some((v) => v.precio_especial && v.precio === m.precioDesde) ? ESPECIAL : '');

  const versionBase = (m) => {
    let mejor = 0;
    m.versiones.forEach((v, i) => { if (esNum(v.precio) && (!esNum(m.versiones[mejor].precio) || v.precio < m.versiones[mejor].precio)) mejor = i; });
    return mejor;
  };

  /* ---------- Estado ---------- */
  const estado = {
    q: '', marcas: new Set(), tipos: new Set(), motores: new Set(), anios: new Set(),
    rango: '', orden: 'precio-asc', grupo: 'marca',
    comparar: [], soloDif: false, soloDifModelo: false,
    modoComparar: 'tabla',
    fin: null, finAbierto: false,
  };

  /* ---------- Mensualidad estimada ---------- */
  // Supuestos que escribe quien usa la app. No son una oferta de ninguna marca ni financiera.
  const PLAZOS = [12, 24, 36, 48, 60, 72];
  const limpiarFin = (f) => {
    const x = f && typeof f === 'object' ? f : {};
    const entre = (v, min, max, base) => {
      const n = v === '' || v == null ? NaN : Number(v);
      return Number.isFinite(n) ? Math.min(max, Math.max(min, n)) : base;
    };
    return {
      // El enganche se escribe como porcentaje del precio o como cantidad fija en pesos.
      modo: x.modo === 'monto' ? 'monto' : 'pct',
      enganche: entre(x.enganche, 0, 90, 20),
      engancheMonto: Math.round(entre(x.engancheMonto, 0, 20000000, 100000)),
      plazo: PLAZOS.includes(Number(x.plazo)) ? Number(x.plazo) : 48,
      tasa: entre(x.tasa, 0, 80, 14),
      iva: x.iva !== false,
    };
  };
  try { estado.fin = limpiarFin(JSON.parse(localStorage.getItem(CLAVE_FIN) || 'null')); } catch { estado.fin = limpiarFin(null); }
  const guardarFin = () => { try { localStorage.setItem(CLAVE_FIN, JSON.stringify(estado.fin)); } catch { /* sin almacenamiento */ } };

  // Crédito con pagos fijos sobre el precio de lista. El IVA se aplica a los intereses (16%).
  function mensualidad(precioLista) {
    if (!esNum(precioLista)) return null;
    const { modo, enganche, engancheMonto, plazo, tasa, iva } = estado.fin;
    const pagoInicial = modo === 'monto' ? Math.min(engancheMonto, precioLista) : (precioLista * enganche) / 100;
    const monto = precioLista - pagoInicial;
    const r = (tasa / 100 / 12) * (iva ? 1.16 : 1);
    const pago = r > 0 ? (monto * r) / (1 - (1 + r) ** -plazo) : monto / plazo;
    return { pagoInicial, monto, pago, total: pagoInicial + pago * plazo, parte: precioLista > 0 ? (pagoInicial / precioLista) * 100 : null };
  }
  const plazoTasaFin = () => {
    const f = estado.fin;
    return `${f.plazo} meses, tasa ${fNum.format(f.tasa)}% anual${f.iva ? ' más IVA de intereses' : ''}`;
  };
  const supuestosFin = () => {
    const f = estado.fin;
    return `${f.modo === 'monto' ? fMXN.format(f.engancheMonto) : `${fNum.format(f.enganche)}%`} de enganche, ${plazoTasaFin()}`;
  };
  const NOTA_FIN = ' La mensualidad es un cálculo aproximado con los supuestos indicados, que puedes cambiar; no es una oferta de la marca ni incluye seguro, comisiones o promociones.';
  const panelFin = () => {
    const f = estado.fin;
    const enPesos = f.modo === 'monto';
    return `
      <section class="fin" aria-label="Mensualidad estimada">
        <div class="fin-cab">
          <strong>Mensualidad estimada</strong>
          <span class="campo fin-eng"><label for="fin-enganche">Enganche</label>
            <input id="fin-enganche" type="number" min="0" ${enPesos ? 'step="1000"' : 'max="90" step="1"'} inputmode="decimal" value="${enPesos ? f.engancheMonto : f.enganche}" data-accion="fin" data-campo="${enPesos ? 'engancheMonto' : 'enganche'}">
            <select aria-label="Cómo se escribe el enganche" data-accion="fin" data-campo="modo"><option value="pct" ${enPesos ? '' : 'selected'}>% del precio</option><option value="monto" ${enPesos ? 'selected' : ''}>pesos</option></select></span>
          <span class="fin-resumen">${esc(plazoTasaFin())}</span>
        </div>
        <details class="fin-mas" ${estado.finAbierto ? 'open' : ''}>
          <summary class="fin-cambiar">Cambiar plazo y tasa</summary>
          <div class="fin-campos">
            <label class="campo">Plazo <select data-accion="fin" data-campo="plazo">${PLAZOS.map((p) => `<option value="${p}" ${p === f.plazo ? 'selected' : ''}>${p} meses</option>`).join('')}</select></label>
            <label class="campo">Tasa anual <input type="number" min="0" max="80" step="0.1" inputmode="decimal" value="${f.tasa}" data-accion="fin" data-campo="tasa"> %</label>
            <label class="interruptor"><input type="checkbox" data-accion="fin" data-campo="iva" ${f.iva ? 'checked' : ''}> Sumar IVA de los intereses (16%)</label>
          </div>
          <p class="fin-nota">Cálculo aproximado de un crédito con pagos fijos sobre el precio de lista. El enganche y la tasa son supuestos que tú escribes: no son una oferta de la marca ni de una financiera, y el enganche mínimo lo fija cada plan. No incluye seguro, comisión por apertura, placas ni promociones. Pide la cotización formal al distribuidor.</p>
        </details>
      </section>`;
  };

  const limpiarSeleccion = (lista) => (Array.isArray(lista) ? lista : [])
    .map((x) => ({ id: String(x.id), vi: Number(x.vi) || 0 }))
    .filter((x) => POR_ID.has(x.id))
    .map((x) => ({ id: x.id, vi: Math.min(Math.max(0, x.vi), POR_ID.get(x.id).versiones.length - 1) }))
    .slice(0, MAX_COMPARAR);

  try { estado.comparar = limpiarSeleccion(JSON.parse(localStorage.getItem(CLAVE) || '[]')); } catch { /* sin almacenamiento */ }
  const guardar = () => { try { localStorage.setItem(CLAVE, JSON.stringify(estado.comparar)); } catch { /* sin almacenamiento */ } };

  const enComparacion = (id) => estado.comparar.some((x) => x.id === id);

  let temporizador;
  function avisar(texto) {
    const a = $('#aviso');
    a.textContent = texto;
    a.hidden = false;
    clearTimeout(temporizador);
    temporizador = setTimeout(() => { a.hidden = true; }, 2600);
  }

  function agregar(id, vi) {
    const m = POR_ID.get(id);
    if (!m) return false;
    const idx = vi == null ? versionBase(m) : vi;
    if (estado.comparar.some((x) => x.id === id && x.vi === idx)) { avisar('Esa versión ya está en la comparación.'); return false; }
    if (estado.comparar.length >= MAX_COMPARAR) { avisar(`Puedes comparar hasta ${MAX_COMPARAR} vehículos a la vez. Quita uno para agregar otro.`); return false; }
    estado.comparar.push({ id, vi: idx });
    guardar();
    return true;
  }
  function quitarModelo(id) { estado.comparar = estado.comparar.filter((x) => x.id !== id); guardar(); }
  function quitarPos(pos) { estado.comparar.splice(pos, 1); guardar(); }

  /* ---------- Catálogo ---------- */
  const RANGOS = [
    ['', 'Cualquier precio'],
    ['0-300000', 'Hasta $300 mil'],
    ['300000-450000', '$300 a $450 mil'],
    ['450000-650000', '$450 a $650 mil'],
    ['650000-1000000', '$650 mil a $1 millón'],
    ['1000000-', 'Más de $1 millón'],
  ];

  // Cada palabra debe aparecer; además, todo lo escrito junto puede coincidir con el nombre sin espacios («cx 5», «t cross»).
  const terminosDe = (q) => norm(q).split(/\s+/).filter(Boolean);
  const encaja = (m, terminos) => terminos.every((t) => coincide(m.busca, t)) || (terminos.length > 1 && coincide(m.busca, terminos.join('')));

  function filtrar() {
    const terminos = terminosDe(estado.q);
    const [min, max] = estado.rango ? estado.rango.split('-').map((x) => (x === '' ? Infinity : Number(x))) : [null, null];
    return MODELOS.filter((m) => {
      if (estado.marcas.size && !estado.marcas.has(m.marca)) return false;
      if (estado.tipos.size && !estado.tipos.has(m.tipo)) return false;
      if (estado.anios.size && !estado.anios.has(String(m.anio))) return false;
      if (estado.motores.size && !m.motorizaciones.some((x) => estado.motores.has(x))) return false;
      if (estado.rango && !m.versiones.some((v) => esNum(v.precio) && v.precio >= min && v.precio <= max)) return false;
      return encaja(m, terminos);
    });
  }

  function ordenar(lista) {
    const nulosAlFinal = (a, b, dir) => {
      if (a == null && b == null) return 0;
      if (a == null) return 1;
      if (b == null) return -1;
      return dir * (a - b);
    };
    const por = {
      'precio-asc': (a, b) => nulosAlFinal(a.precioDesde, b.precioDesde, 1),
      'precio-desc': (a, b) => nulosAlFinal(a.precioDesde, b.precioDesde, -1),
      potencia: (a, b) => nulosAlFinal(a.potMax, b.potMax, -1),
      nombre: (a, b) => a.nombre.localeCompare(b.nombre, 'es'),
    }[estado.orden];
    return lista.slice().sort((a, b) => por(a, b) || a.nombre.localeCompare(b.nombre, 'es'));
  }

  function tarjeta(m) {
    const dentro = enComparacion(m.id);
    const mot = m.motorizaciones.length ? ` · ${m.motorizaciones.join(', ')}` : '';
    return `
      <article class="tarjeta">
        <a class="tarjeta-img" href="#modelo-${esc(m.id)}" tabindex="-1" aria-hidden="true">${imagen(m)}</a>
        <div class="tarjeta-cuerpo">
          <p class="sobre">${esc(m.marca)} · ${esc(m.anio)}</p>
          <h3><a href="#modelo-${esc(m.id)}">${esc(m.nombre)}</a></h3>
          <p class="cat">${esc(m.categoria || m.tipo)}${esc(mot)}</p>
          <p class="desde">${esNum(m.precioDesde) ? `Desde <strong>${precio(m.precioDesde)}</strong>${desdeEspecial(m)}` : 'Precio no publicado'}</p>
          <p class="meta">${plural(m.versiones.length, 'versión', 'versiones')}${m.potMax ? ` · hasta ${fNum.format(m.potMax)} hp` : ''}</p>
          <div class="acciones">
            <a class="btn" href="#modelo-${esc(m.id)}">Ver ficha</a>
            <button class="btn sec ${dentro ? 'activo' : ''}" data-accion="alternar" data-id="${esc(m.id)}" aria-pressed="${dentro}">${dentro ? 'Agregado ✓' : 'Comparar'}</button>
          </div>
        </div>
      </article>`;
  }

  const chips = (titulo, clave, valores) => (valores.length < 2 ? '' : `
    <div class="grupo-chips" role="group" aria-label="${esc(titulo)}">
      <span>${esc(titulo)}</span>
      ${valores.map((v) => `<button class="chip" data-accion="chip" data-clave="${clave}" data-valor="${esc(v)}" aria-pressed="${estado[clave].has(v)}">${esc(v)}</button>`).join('')}
    </div>`);

  function vistaCatalogo() {
    if (!MODELOS.length) {
      return `<h1 class="titulo">Catálogo</h1>
        <div class="vacio"><h2>Todavía no hay datos cargados</h2>
        <p>Genera el catálogo con <code>node tools/armar-catalogo.mjs</code> y vuelve a abrir esta página.</p></div>`;
    }
    const marcas = MARCAS.map((b) => b.marca);
    const tipos = TIPOS.filter((t) => MODELOS.some((m) => m.tipo === t));
    const motores = MOTORIZACIONES.filter((t) => MODELOS.some((m) => m.motorizaciones.includes(t)));
    const anios = [...new Set(MODELOS.map((m) => String(m.anio)))].sort();
    return `
      <h1 class="titulo">Autos nuevos 2026 y 2027 en México</h1>
      ${avisoActualizacion() ? `<p class="nota-fuente actualizacion">${avisoActualizacion()}</p>` : ''}
      <p class="bajada">${plural(MODELOS.length, 'modelo', 'modelos')} de ${marcas.join(', ')}, con las versiones, precios de lista y fichas técnicas que publica cada marca en su página oficial. Elige hasta ${MAX_COMPARAR} para compararlos lado a lado, ver en qué gana cada uno contra sus rivales y estimar la mensualidad.</p>
      <section class="filtros" aria-label="Filtros">
        <div class="filtros-fila">
          <input class="buscar" id="buscar" type="search" placeholder="Buscar por nombre, marca, modelo o versión (ej. CX-5, camioneta, eléctrico)" value="${esc(estado.q)}" aria-label="Buscar">
          <label class="campo">Precio
            <select id="rango">${RANGOS.map(([v, t]) => `<option value="${v}" ${estado.rango === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
          </label>
          <label class="campo">Ordenar
            <select id="orden">
              <option value="precio-asc">Menor precio</option>
              <option value="precio-desc">Mayor precio</option>
              <option value="potencia">Más potencia</option>
              <option value="nombre">Nombre</option>
            </select>
          </label>
          <label class="campo">Agrupar
            <select id="grupo">
              <option value="marca">Por marca y categoría oficial</option>
              <option value="tipo">Por tipo de vehículo</option>
              <option value="ninguno">Sin agrupar</option>
            </select>
          </label>
        </div>
        ${chips('Marca', 'marcas', marcas)}
        ${chips('Tipo', 'tipos', tipos)}
        ${chips('Motorización', 'motores', motores)}
        ${chips('Año modelo', 'anios', anios)}
      </section>
      <div id="resultados"></div>`;
  }

  function pintarResultados() {
    const caja = $('#resultados');
    if (!caja) return;
    const lista = ordenar(filtrar());
    const hayFiltros = estado.q || estado.rango || estado.marcas.size || estado.tipos.size || estado.motores.size || estado.anios.size;
    let html = `<p class="resumen">${plural(lista.length, 'modelo', 'modelos')}${hayFiltros ? ' con estos filtros · <button class="enlace-btn" data-accion="limpiar">Quitar filtros</button>' : ''}</p>`;

    if (!lista.length) {
      html += '<div class="vacio"><h2>Ningún modelo coincide</h2><p>Prueba con menos filtros o con otra búsqueda.</p></div>';
    } else if (estado.grupo === 'ninguno') {
      html += `<div class="grupo"><div class="rejilla">${lista.map(tarjeta).join('')}</div></div>`;
    } else if (estado.grupo === 'tipo') {
      for (const t of TIPOS) {
        const g = lista.filter((m) => m.tipo === t);
        if (!g.length) continue;
        html += `<section class="grupo"><div class="grupo-cab"><h2>${esc(t)}</h2><span>${plural(g.length, 'modelo', 'modelos')}</span></div>
          <div class="subgrupo"><div class="rejilla">${g.map(tarjeta).join('')}</div></div></section>`;
      }
    } else {
      for (const b of MARCAS) {
        const g = lista.filter((m) => m.marca === b.marca);
        if (!g.length) continue;
        const cats = [...new Set(g.slice().sort((x, y) => (x.ordenCat < 0 ? 99 : x.ordenCat) - (y.ordenCat < 0 ? 99 : y.ordenCat)).map((m) => m.categoria || 'Sin categoría'))];
        const sitio = urlOk(b.sitio);
        html += `<section class="grupo"><div class="grupo-cab"><h2>${esc(b.marca)}</h2><span>${plural(g.length, 'modelo', 'modelos')}</span>
          ${sitio ? `<a href="${esc(sitio)}" target="_blank" rel="noopener noreferrer">Página oficial ↗</a>` : ''}</div>`;
        for (const c of cats) {
          const sub = g.filter((m) => (m.categoria || 'Sin categoría') === c);
          html += `<div class="subgrupo"><h3>${esc(c)}</h3><div class="rejilla">${sub.map(tarjeta).join('')}</div></div>`;
        }
        html += '</section>';
      }
    }
    caja.innerHTML = html;
  }

  /* ---------- Tabla comparativa ---------- */
  const texto = (v) => esc(v);
  const numero = (v) => (esNum(v) ? fNum.format(v) : esc(v));
  const conUnidad = (u, dec) => (v) => (esNum(v)
    ? `${dec ? v.toLocaleString('es-MX', { minimumFractionDigits: dec, maximumFractionDigits: dec }) : fNum.format(v)} ${u}`
    : esc(v));
  const lista = (v) => (Array.isArray(v) && v.length ? `<ul>${v.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>` : esc(v));
  // Junto a cada potencia en kW se pone su equivalencia en hp, calculada aquí (no la publica la marca).
  const KW_A_HP = 1.341;
  const motorTexto = (v) => esc(v).replace(/(\d+(?:[.,]\d+)?)\s*kW(?!h)/g, (t, num) =>
    `${t} <span class="equiv" title="Equivalencia calculada: 1 kW = ${KW_A_HP} hp">≈ ${Math.round(Number(num.replace(',', '.')) * KW_A_HP)} hp</span>`);

  // Explicaciones cortas junto al nombre de algunos renglones.
  const AYUDAS = {
    Motor: 'Los hp que aparecen con «≈» junto a los kW son una conversión calculada (1 kW = 1.341 hp), no una cifra de la marca.',
    'Rendimiento en ciudad': 'Cifra que publica cada marca. Las marcas pueden medirla con pruebas distintas; para comparar entre marcas usa la cifra de la CONUEE, más abajo.',
    'Rendimiento en carretera': 'Cifra que publica cada marca. Las marcas pueden medirla con pruebas distintas; para comparar entre marcas usa la cifra de la CONUEE, más abajo.',
    'Rendimiento combinado': 'Cifra que publica cada marca. Las marcas pueden medirla con pruebas distintas; para comparar entre marcas usa la cifra de la CONUEE, más abajo.',
    Combinado: 'Cifra del catálogo oficial de la CONUEE: se obtiene con la misma prueba de laboratorio para todas las marcas, por eso es la más comparable en México.',
  };
  const ayuda = (etq) => (AYUDAS[etq]
    ? ` <span class="ayuda" tabindex="0" role="note" aria-label="${esc(AYUDAS[etq])}" data-ayuda="${esc(AYUDAS[etq])}">?</span>` : '');

  // [clave, etiqueta, formato, criterio de "mejor"]
  const SECCIONES = [
    ['Motor y desempeño', [
      ['tipo_motorizacion', 'Motorización', texto],
      ['motor', 'Motor', motorTexto],
      ['cilindrada_l', 'Cilindrada', conUnidad('L', 1)],
      ['potencia_hp', 'Potencia', conUnidad('hp'), 'max'],
      ['torque_lbpie', 'Torque', (v) => (esNum(v) ? `${fNum.format(v)} lb-pie (${Math.round(v * 1.3558)} Nm)` : esc(v)), 'max'],
      ['transmision', 'Transmisión', texto],
      ['traccion', 'Tracción', texto],
      ['aceleracion_0_100_s', '0 a 100 km/h', conUnidad('s', 1), 'min'],
    ]],
    ['Consumo y autonomía', [
      ['rendimiento_ciudad_kml', 'Rendimiento en ciudad', conUnidad('km/l'), 'max'],
      ['rendimiento_carretera_kml', 'Rendimiento en carretera', conUnidad('km/l'), 'max'],
      ['rendimiento_combinado_kml', 'Rendimiento combinado', conUnidad('km/l'), 'max'],
      ['tanque_l', 'Tanque de combustible', conUnidad('L')],
      ['bateria_kwh', 'Batería', conUnidad('kWh')],
      ['autonomia_km', 'Autonomía eléctrica', conUnidad('km'), 'max'],
      ['autonomia_total_km', 'Autonomía total combinada', conUnidad('km'), 'max'],
      ['carga_rapida', 'Carga', texto],
    ]],
    ['Dimensiones y capacidades', [
      ['largo_mm', 'Largo', conUnidad('mm')],
      ['ancho_mm', 'Ancho', conUnidad('mm')],
      ['alto_mm', 'Alto', conUnidad('mm')],
      ['distancia_ejes_mm', 'Distancia entre ejes', conUnidad('mm')],
      ['altura_piso_mm', 'Altura al piso', conUnidad('mm')],
      ['peso_kg', 'Peso vehicular', conUnidad('kg')],
      ['pasajeros', 'Pasajeros', numero],
      ['cajuela_l', 'Cajuela', conUnidad('L'), 'max'],
      ['capacidad_carga_kg', 'Capacidad de carga', conUnidad('kg'), 'max'],
      ['capacidad_arrastre_kg', 'Capacidad de arrastre', conUnidad('kg'), 'max'],
    ]],
    ['Chasis', [
      ['rines', 'Rines', texto],
      ['frenos', 'Frenos', texto],
      ['suspension_delantera', 'Suspensión delantera', texto],
      ['suspension_trasera', 'Suspensión trasera', texto],
    ]],
    ['Seguridad', [
      ['bolsas_aire', 'Bolsas de aire', numero, 'max'],
      ['seguridad', 'Asistencias y seguridad', lista],
    ]],
    ['Equipamiento', [
      ['equipamiento', 'Equipamiento destacado', lista],
    ]],
  ];

  const vacio = (v) => v == null || v === '' || (Array.isArray(v) && !v.length);

  // Fuente de un dato cuando no viene de la ficha técnica ni de la página del modelo.
  const ETIQUETAS = Object.fromEntries(SECCIONES.flatMap(([, campos]) => campos.map(([clave, etq]) => [clave, etq])));
  ETIQUETAS.garantia = 'Garantía';
  ETIQUETAS.equipo = 'Equipamiento comparable';
  const TIPOS_FUENTE = { manual: 'Manual', catalogo: 'Catálogo', sitio: 'Sitio oficial', gobierno: 'Gobierno' };
  const fuenteValida = (f) => f && typeof f === 'object' && Object.hasOwn(TIPOS_FUENTE, f.tipo);
  const marcaFuente = (f) => (fuenteValida(f)
    ? ` <span class="fte fte-${f.tipo}" title="${esc(f.detalle || TIPOS_FUENTE[f.tipo])}">${TIPOS_FUENTE[f.tipo]}</span>` : '');
  function listaFuentes(v) {
    const grupos = new Map();
    for (const [campo, f] of Object.entries(v.fuentes || {})) {
      if (!fuenteValida(f)) continue;
      const llave = `${f.tipo}|${f.detalle || ''}|${f.url || ''}`;
      if (!grupos.has(llave)) grupos.set(llave, { f, campos: [] });
      grupos.get(llave).campos.push(ETIQUETAS[campo] || campo);
    }
    if (!grupos.size) return '<span class="nd">—</span>';
    return `<ul class="fuentes">${[...grupos.values()].map(({ f, campos }) => {
      const u = urlOk(f.url);
      return `<li><b>${esc(campos.join(', '))}:</b> ${esc(f.detalle || TIPOS_FUENTE[f.tipo])}${u ? ` <a href="${esc(u)}" target="_blank" rel="noopener noreferrer">Ver ↗</a>` : ''}</li>`;
    }).join('')}</ul>`;
  }

  const selectorVersion = (it, pos) => {
    const { m } = it; const v = m.versiones[it.vi] || m.versiones[0];
    return m.versiones.length > 1
      // Botones de versión en una tira que se desliza de lado cuando no caben.
      ? `<div class="versiones" role="group" aria-label="Versión de ${esc(m.nombre)}">${m.versiones.map((x, i) => `<button type="button" class="ver-btn" data-accion="cambiar-version" data-pos="${pos}" data-vi="${i}" aria-pressed="${i === it.vi}"${esNum(x.precio) ? ` title="${esc(precio(x.precio))}"` : ''}>${esc(x.nombre)}</button>`).join('')}</div>`
      : `<span class="col-version">${esc(v.nombre)}</span>`;
  };

  function tablaComparativa(items, modo, soloDif) {
    const n = items.length;
    const vs = items.map((it) => it.m.versiones[it.vi] || it.m.versiones[0]);
    const comparar = modo === 'comparador';

    const fila = (etq, valores, fmt, criterio, clase, clave) => {
      if (valores.every(vacio)) return '';
      if (soloDif && n > 1 && valores.every((v) => JSON.stringify(v ?? null) === JSON.stringify(valores[0] ?? null))) return '';
      let mejor = null;
      const nums = valores.filter(esNum);
      if (criterio && n > 1 && nums.length > 1 && new Set(nums).size > 1) mejor = criterio === 'max' ? Math.max(...nums) : Math.min(...nums);
      return `<tr${clase ? ` class="${clase}"` : ''}><th scope="row">${esc(etq)}${ayuda(etq)}</th>${valores.map((v, i) => (vacio(v)
        ? '<td><span class="nd">—</span></td>'
        : `<td${mejor != null && v === mejor ? ' class="mejor"' : ''}>${fmt(v, i)}${clave ? marcaFuente(vs[i].fuentes?.[clave]) : ''}</td>`)).join('')}</tr>`;
    };

    // Rendimiento del catálogo oficial de gobierno: va en renglones aparte porque es una prueba de laboratorio
    // igual para todas las marcas, y no debe mezclarse con el rendimiento que publica cada marca.
    const seccionGobierno = () => {
      const gob = vs.map((v) => (v.gobierno && typeof v.gobierno === 'object' ? v.gobierno : {}));
      const filas = [['ciudad', 'Ciudad'], ['carretera', 'Carretera'], ['combinado', 'Combinado']]
        .map(([k, etq]) => fila(etq, gob.map((g) => g[k]), conUnidad('km/l'), 'max')).join('');
      if (!filas) return '';
      const origen = `<tr><th scope="row">Registro oficial</th>${gob.map((g) => {
        if (!g.registro) return '<td><span class="nd">—</span></td>';
        const u = urlOk(g.url);
        return `<td><span class="nd">«${esc(g.registro)}», catálogo ${esc(g.anio)}</span>${u ? ` <a href="${esc(u)}" target="_blank" rel="noopener noreferrer">Ver ↗</a>` : ''}</td>`;
      }).join('')}</tr>`;
      return `<tr class="sec sec-gob"><th colspan="${n + 1}">Rendimiento según el gobierno · CONUEE, prueba de laboratorio</th></tr>${filas}${origen}`;
    };

    let cuerpo = '';
    const precios = vs.map((v) => (esNum(v.precio) ? v.precio : null));
    cuerpo += fila('Precio de lista', precios, (v, i) => `<strong>${precio(v)}</strong>${vs[i].precio_especial ? ESPECIAL : ''}`, comparar ? 'min' : null);
    if (comparar && n > 1 && esNum(precios[0]) && precios.slice(1).some(esNum)) {
      cuerpo += `<tr><th scope="row">Diferencia contra el primero</th>${precios.map((p, i) => {
        if (i === 0) return '<td><span class="nd">Referencia</span></td>';
        if (!esNum(p)) return '<td><span class="nd">—</span></td>';
        const d = p - precios[0];
        if (d === 0) return '<td>Mismo precio</td>';
        const pct = Math.abs((d / precios[0]) * 100).toFixed(1);
        return `<td><span class="${d > 0 ? 'dif-mas' : 'dif-menos'}">${d > 0 ? '+' : '−'}${fMXN.format(Math.abs(d))}</span> (${d > 0 ? '+' : '−'}${pct}%)</td>`;
      }).join('')}</tr>`;
    }
    cuerpo += fila('Promoción o nota de precio', vs.map((v) => v.precio_nota), texto);

    // Mensualidad estimada con los supuestos del panel de financiamiento.
    const fin = precios.map((p) => mensualidad(p));
    const dinero = (v) => fMXN.format(v);
    const filasFin = fila('Enganche', fin.map((f) => f?.pagoInicial), dinero)
      + (estado.fin.modo === 'monto' ? fila('Enganche como parte del precio', fin.map((f) => f?.parte), (v) => `${fNum.format(v)}%`) : '')
      + fila('Monto a financiar', fin.map((f) => f?.monto), dinero)
      + fila('Mensualidad estimada', fin.map((f) => f?.pago), (v) => `<strong>${dinero(v)}</strong> al mes`, comparar ? 'min' : null)
      + fila('Total a pagar', fin.map((f) => f?.total), dinero, comparar ? 'min' : null);
    if (filasFin) cuerpo += `<tr class="sec sec-fin"><th colspan="${n + 1}">Mensualidad estimada · ${esc(supuestosFin())}</th></tr>${filasFin}`;

    // Equipamiento comparable: los mismos renglones para todos, con sí, no o sin publicar.
    const seccionEquipo = () => {
      const eq = vs.map((v) => (v.specs.equipo && typeof v.specs.equipo === 'object' ? v.specs.equipo : null));
      if (!EQUIPO.length || !eq.some((e) => e && Object.keys(e).length)) return '';
      const celda = (x) => (x === true ? '<td class="eq-si">Sí</td>' : x === false ? '<td class="eq-no">No</td>' : '<td><span class="nd">—</span></td>');
      let filas = '';
      for (const g of EQUIPO) {
        const propias = g.items.map((it) => {
          const vals = eq.map((e) => (e ? e[it.clave] : undefined));
          if (soloDif && n > 1 && vals.every((x) => x === vals[0])) return '';
          return `<tr><th scope="row" title="${esc(it.criterio || '')}">${esc(it.etiqueta)}</th>${vals.map(celda).join('')}</tr>`;
        }).join('');
        if (propias) filas += `<tr class="sec sub"><th colspan="${n + 1}">${esc(g.titulo)}</th></tr>${propias}`;
      }
      if (!filas) return '';
      const resumen = `<tr><th scope="row">Resumen</th>${eq.map((e) => {
        if (!e || !Object.keys(e).length) return '<td><span class="nd">La marca no lo publica por versión</span></td>';
        const claves = EQUIPO.flatMap((g) => g.items.map((it) => it.clave));
        const si = claves.filter((k) => e[k] === true).length; const no = claves.filter((k) => e[k] === false).length;
        return `<td><span class="eq-si">${si} sí</span> · ${no} no · <span class="nd">${TOTAL_EQUIPO - si - no} sin publicar</span></td>`;
      }).join('')}</tr>`;
      return `<tr class="sec"><th colspan="${n + 1}">Equipamiento comparable · sí o no según la ficha oficial</th></tr>${resumen}${filas}`;
    };

    for (const [titulo, campos] of SECCIONES) {
      if (titulo === 'Seguridad') cuerpo += seccionEquipo();
      const filas = campos.map(([clave, etq, fmt, criterio]) => fila(etq, vs.map((v) => v.specs[clave]), fmt, criterio, null, clave)).join('');
      if (filas) cuerpo += `<tr class="sec"><th colspan="${n + 1}">${esc(titulo)}</th></tr>${filas}`;
      if (titulo === 'Consumo y autonomía') cuerpo += seccionGobierno();
    }

    // Llamados a revisión de Profeco: son del modelo y año, no de la versión. Van aparte, con su fuente.
    const LL = window.FUENTE_LLAMADOS;
    if (LL) {
      const alertas = `<tr><th scope="row">Alertas de Profeco</th>${items.map((it) => {
        if (!it.m.llamados.length) return `<td><span class="nd">Ninguna encontrada para este modelo y año (revisado el ${fecha(LL.capturado)})</span></td>`;
        return `<td><ul class="fuentes">${it.m.llamados.map((a) => {
          const u = urlOk(a.url);
          return `<li><b>Alerta ${esc(a.numero)}</b>${a.fecha ? ` (${fecha(a.fecha)})` : ''}: ${esc(a.falla)} ${esc(a.remedio || '')}<br><span class="nd">Abarca: ${esc(a.afecta)}.</span>${u ? ` <a href="${esc(u)}" target="_blank" rel="noopener noreferrer">Ver alerta ↗</a>` : ''}</li>`;
        }).join('')}</ul></td>`;
      }).join('')}</tr>`;
      const niv = `<tr><th scope="row">Revisa tu auto por número de serie (NIV)</th>${items.map((it) => {
        const u = urlOk(it.m.buscadorNiv?.url);
        return u ? `<td><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">Buscador de ${esc(it.m.marca)} ↗</a>${it.m.buscadorNiv.detalle ? `<br><span class="nd">${esc(it.m.buscadorNiv.detalle)}</span>` : ''}</td>` : '<td><span class="nd">—</span></td>';
      }).join('')}</tr>`;
      cuerpo += `<tr class="sec sec-gob"><th colspan="${n + 1}">Llamados a revisión · Profeco, Red de Alerta Rápida</th></tr>${alertas}${niv}`;
    }

    let extra = fila('Notas', vs.map((v) => v.notas), texto);
    if (comparar) {
      extra += fila('Garantía', items.map((it) => it.m.garantia), texto, null, null, 'garantia');
      extra += `<tr><th scope="row">Fuente oficial</th>${items.map((it) => {
        const p = urlOk(it.m.url_fuente); const f = urlOk(it.m.url_ficha);
        const enlaces = [p && `<a href="${esc(p)}" target="_blank" rel="noopener noreferrer">Página del modelo ↗</a>`, f && `<a href="${esc(f)}" target="_blank" rel="noopener noreferrer">Ficha técnica ↗</a>`].filter(Boolean);
        return `<td>${enlaces.join('<br>') || '<span class="nd">—</span>'}<br><span class="nd">Consultado el ${fecha(it.m.capturado)}</span></td>`;
      }).join('')}</tr>`;
    }
    const hayFuentes = vs.some((v) => Object.values(v.fuentes || {}).some(fuenteValida));
    if (hayFuentes) extra += `<tr><th scope="row">Datos tomados de otra fuente</th>${vs.map((v) => `<td>${listaFuentes(v)}</td>`).join('')}</tr>`;
    if (extra) cuerpo += `<tr class="sec"><th colspan="${n + 1}">Más información</th></tr>${extra}`;

    const cabeza = items.map((it, pos) => {
      const { m } = it; const v = vs[pos];
      if (!comparar) {
        const ya = estado.comparar.some((x) => x.id === m.id && x.vi === it.vi);
        return `<th scope="col"><span class="col-version">${esc(v.nombre)}</span>
          <div class="col-ctl"><button class="btn sec mini ${ya ? 'activo' : ''}" data-accion="agregar-version" data-id="${esc(m.id)}" data-vi="${it.vi}">${ya ? 'Agregada ✓' : 'Comparar esta versión'}</button></div></th>`;
      }
      const selector = selectorVersion(it, pos);
      return `<th scope="col">
        <div class="col-img">${imagen(m)}</div>
        <span class="col-marca">${esc(m.marca)} · ${esc(m.anio)}</span>
        <a class="col-modelo" href="#modelo-${esc(m.id)}">${esc(m.nombre)}</a>
        <button class="quitar-x" data-accion="quitar-pos" data-pos="${pos}" aria-label="Quitar ${esc(m.nombre)} de la comparación" title="Quitar de la comparación">×</button>
        <div class="col-ctl">${selector}</div>
      </th>`;
    }).join('');

    return `<div class="tabla-caja"><table class="comp"><thead><tr><th>${comparar ? 'Vehículo' : 'Versión'}</th>${cabeza}</tr></thead><tbody>${cuerpo}</tbody></table></div>${hayFuentes ? '<p class="leyenda">Las etiquetas <span class="fte fte-manual">Manual</span> <span class="fte fte-catalogo">Catálogo</span> <span class="fte fte-sitio">Sitio oficial</span> marcan datos que no vienen de la ficha técnica sino de otro documento del sitio oficial de la marca. El detalle de cada fuente está al final de la tabla.</p>' : ''}`;
  }

  /* ---------- Argumentario: en qué gana mi vehículo contra cada rival ---------- */
  // [clave, etiqueta, formato, criterio, diferencia en unidades en lugar de porcentaje]
  const ARG_CAMPOS = [
    ['potencia_hp', 'Potencia', conUnidad('hp'), 'max'],
    ['torque_lbpie', 'Torque', conUnidad('lb-pie'), 'max'],
    ['aceleracion_0_100_s', 'Aceleración de 0 a 100 km/h', conUnidad('s', 1), 'min'],
    ['autonomia_km', 'Autonomía eléctrica', conUnidad('km'), 'max'],
    ['autonomia_total_km', 'Autonomía total combinada', conUnidad('km'), 'max'],
    ['pasajeros', 'Pasajeros', numero, 'max', true],
    ['cajuela_l', 'Cajuela', conUnidad('L'), 'max'],
    ['distancia_ejes_mm', 'Distancia entre ejes', conUnidad('mm'), 'max'],
    ['altura_piso_mm', 'Altura al piso', conUnidad('mm'), 'max'],
    ['capacidad_carga_kg', 'Capacidad de carga', conUnidad('kg'), 'max'],
    ['capacidad_arrastre_kg', 'Capacidad de arrastre', conUnidad('kg'), 'max'],
    ['bolsas_aire', 'Bolsas de aire', numero, 'max', true],
  ];
  const pct = (p) => `${p < 10 ? p.toFixed(1) : Math.round(p)}%`;

  // a es el vehículo propio y b el rival: { m, v }. Solo compara datos que publican los dos.
  function argumentos(a, b) {
    const gana = []; const pierde = []; const empata = []; const soloUno = [];
    const poner = (etq, x, y, fmt, criterio, enUnidades, nota) => {
      if (!esNum(x) || !esNum(y)) { if (esNum(x) !== esNum(y)) soloUno.push(etq); return; }
      if (x === y) { empata.push(`${etq} (${fmt(x)})`); return; }
      const mio = criterio === 'max' ? x > y : x < y;
      const dif = Math.abs(x - y);
      const base = Math.abs(mio ? y : x);
      const rel = base ? (dif / base) * 100 : 0;
      // Una diferencia menor al 1% no es argumento de venta: se cuenta como empate.
      if (!enUnidades && rel < 1) { empata.push(`${etq} (prácticamente igual: ${fmt(x)} y ${fmt(y)})`); return; }
      const palabra = criterio === 'max' ? 'más' : 'menos';
      const cuanto = enUnidades === true ? `${fNum.format(dif)} ${palabra}`
        : typeof enUnidades === 'function' ? `${enUnidades(dif)} ${palabra}, ${pct(rel)}`
          : `${pct(rel)} ${palabra}`;
      (mio ? gana : pierde).push({ etq, mejor: fmt(mio ? x : y), peor: fmt(mio ? y : x), cuanto, nota, peso: etq === 'Precio de lista' ? 1e9 : rel });
    };

    const pa = a.v.precio; const pb = b.v.precio;
    const ma = mensualidad(pa); const mb = mensualidad(pb);
    const notaMes = ma && mb && pa !== pb
      ? `Unos ${fMXN.format(Math.abs(ma.pago - mb.pago))} menos al mes con ${supuestosFin()}.` : '';
    poner('Precio de lista', pa, pb, (v) => fMXN.format(v), 'min', (d) => fMXN.format(d), notaMes);

    for (const [clave, etq, fmt, criterio, enUnidades] of ARG_CAMPOS.slice(0, 3)) poner(etq, a.v.specs[clave], b.v.specs[clave], fmt, criterio, enUnidades);
    // El rendimiento solo es comparable con el mismo método: se prefiere el del gobierno cuando los dos lo tienen.
    const ga = a.v.gobierno?.combinado; const gb = b.v.gobierno?.combinado;
    if (esNum(ga) && esNum(gb)) poner('Rendimiento combinado según el gobierno', ga, gb, conUnidad('km/l'), 'max');
    else poner('Rendimiento combinado', a.v.specs.rendimiento_combinado_kml, b.v.specs.rendimiento_combinado_kml, conUnidad('km/l'), 'max', false, 'Cifra que publica cada marca; pueden venir de pruebas distintas.');
    const NOTAS_ARG = { cajuela_l: 'Confirma que las dos cifras midan lo mismo: con o sin tercera fila en uso, hasta la cubierta o hasta el techo.' };
    for (const [clave, etq, fmt, criterio, enUnidades] of ARG_CAMPOS.slice(3)) poner(etq, a.v.specs[clave], b.v.specs[clave], fmt, criterio, enUnidades, NOTAS_ARG[clave]);

    const ea = a.v.specs.equipo; const eb = b.v.specs.equipo;
    const eq = { gana: [], pierde: [], rivalCalla: [], yoCallo: [] };
    for (const g of EQUIPO) for (const it of g.items) {
      const x = ea?.[it.clave]; const y = eb?.[it.clave];
      if (x === true && y === false) eq.gana.push(it.etiqueta);
      else if (x === false && y === true) eq.pierde.push(it.etiqueta);
      else if (x === true && y == null) eq.rivalCalla.push(it.etiqueta);
      else if (y === true && x == null) eq.yoCallo.push(it.etiqueta);
    }
    const orden = (l) => l.sort((p, q) => q.peso - p.peso);
    return { gana: orden(gana), pierde: orden(pierde), empata, soloUno, eq };
  }

  let textosArgumentos = [];
  function tarjetaArgumentos(a, b, pos) {
    const r = argumentos(a, b);
    const nom = (o) => `${conMarca(o.m)} ${o.v.nombre}`;
    const corto = (o) => o.m.nombre;
    const li = (i) => `<li><b>${esc(i.etq)}:</b> ${i.mejor} contra ${i.peor} <span class="arg-dif">${esc(i.cuanto)}</span>${i.nota ? `<small>${esc(i.nota)}</small>` : ''}</li>`;
    const liEquipo = (titulo, l) => (l.length ? `<li><b>${esc(titulo)}:</b> ${esc(l.join(', '))}</li>` : '');
    const columna = (clase, titulo, sub, l, equipo, vacia) => `
      <div class="arg-col ${clase}">
        <h3>${esc(titulo)} <span class="arg-n">${l.length + (equipo.length ? 1 : 0)}</span></h3>
        ${sub ? `<p class="arg-sub">${esc(sub)}</p>` : ''}
        ${l.length || equipo.length ? `<ul>${l.map(li).join('')}${liEquipo(clase === 'arg-mio' ? 'Equipo que trae y el rival no' : 'Equipo que trae el rival y el tuyo no', equipo)}</ul>` : `<p class="nd">${esc(vacia)}</p>`}
      </div>`;
    const pieArg = [
      r.empata.length && `<p><b>Empates:</b> ${esc(r.empata.join(' · '))}</p>`,
      r.eq.rivalCalla.length && `<p><b>Equipo que el tuyo trae y ${esc(b.m.marca)} no publica para esta versión:</b> ${esc(r.eq.rivalCalla.join(', '))}</p>`,
      r.eq.yoCallo.length && `<p><b>Equipo que el rival trae y ${esc(a.m.marca)} no publica para esta versión:</b> ${esc(r.eq.yoCallo.join(', '))}</p>`,
      r.soloUno.length && `<p><b>Solo una de las dos marcas publica:</b> ${esc(r.soloUno.join(', '))}</p>`,
      (a.m.garantia || b.m.garantia) && `<p><b>Garantía:</b> ${esc(corto(a))}: ${esc(a.m.garantia || 'no publicada')} · ${esc(corto(b))}: ${esc(b.m.garantia || 'no publicada')}</p>`,
    ].filter(Boolean).join('');

    // Mismo contenido en texto simple, para pegarlo en un mensaje.
    const plano = (i) => `- ${i.etq}: ${i.mejor} contra ${i.peor} (${i.cuanto})`;
    const bloque = (titulo, l, etqEquipo, equipo) => (l.length || equipo.length
      ? [`${titulo}:`, ...l.map(plano), ...(equipo.length ? [`- ${etqEquipo}: ${equipo.join(', ')}`] : []), ''] : []);
    textosArgumentos[pos] = [
      `${nom(a)} (${a.m.anio}) contra ${nom(b)} (${b.m.anio})`, '',
      ...bloque(`Dónde gana ${corto(a)}`, r.gana, 'Equipo que trae y el rival no', r.eq.gana),
      ...bloque(`Dónde gana ${corto(b)}`, r.pierde, 'Equipo que trae y el otro no', r.eq.pierde),
      ...(r.empata.length ? [`Empates: ${r.empata.join(' · ')}`, ''] : []),
      `Datos de las páginas oficiales de ${a.m.marca === b.m.marca ? a.m.marca : `${a.m.marca} y ${b.m.marca}`} México; precios de lista. Confirma precio y equipamiento con el distribuidor.`,
    ].join('\n');

    return `
      <section class="arg">
        <header class="arg-cab">
          <div>
            <p class="sobre">Tu vehículo contra el rival ${pos}</p>
            <h2>${esc(nom(a))} <span>contra</span> ${esc(nom(b))}</h2>
          </div>
          <p class="arg-marcador"><b class="eq-si">Gana en ${r.gana.length + (r.eq.gana.length ? 1 : 0)}</b> · <b class="eq-no">pierde en ${r.pierde.length + (r.eq.pierde.length ? 1 : 0)}</b> · empata en ${r.empata.length}</p>
          ${ENMARCADA ? '' : `<button class="btn sec mini" data-accion="copiar-arg" data-pos="${pos}">Copiar como texto</button>`}
        </header>
        <div class="arg-cols">
          ${columna('arg-mio', `Dónde gana ${corto(a)}`, '', r.gana, r.eq.gana, 'Con los datos publicados no hay una ventaja medible. Apóyate en garantía, servicio y prueba de manejo.')}
          ${columna('arg-rival', `Dónde gana ${corto(b)}`, 'Para preparar las objeciones del cliente.', r.pierde, r.eq.pierde, 'El rival no gana en ningún dato publicado.')}
        </div>
        ${pieArg ? `<div class="arg-pie">${pieArg}</div>` : ''}
      </section>`;
  }

  function vistaArgumentos(items) {
    textosArgumentos = [];
    const lado = (it) => ({ m: it.m, v: it.m.versiones[it.vi] || it.m.versiones[0] });
    const tira = `<div class="tira">${items.map((it, pos) => `
      <div class="tira-item ${pos === 0 ? 'mio' : ''}">
        <button class="quitar-x" data-accion="quitar-pos" data-pos="${pos}" aria-label="Quitar ${esc(it.m.nombre)}" title="Quitar">×</button>
        <span class="col-marca">${pos === 0 ? 'Tu vehículo' : `Rival ${pos}`} · ${esc(it.m.marca)} ${esc(it.m.anio)}</span>
        <a class="col-modelo" href="#modelo-${esc(it.m.id)}">${esc(it.m.nombre)}</a>
        <div class="col-ctl">${selectorVersion(it, pos)}
          ${pos > 0 ? `<button class="btn sec mini" data-accion="hacer-mio" data-pos="${pos}">Poner como mío</button>` : ''}</div>
      </div>`).join('')}</div>`;
    if (items.length < 2) {
      return `${tira}<div class="vacio"><h2>Agrega al menos un rival</h2><p>El primero de la lista es tu vehículo; agrega con el selector de arriba los modelos contra los que quieres argumentar.</p></div>`;
    }
    const propio = lado(items[0]);
    return `${tira}${items.slice(1).map((it, i) => tarjetaArgumentos(propio, lado(it), i + 1)).join('')}
      <p class="leyenda">Solo se cuentan como ventaja los datos que publican las dos marcas. En equipamiento, una ventaja exige que la ficha oficial del rival diga que no lo trae; lo que el rival simplemente no publica se lista aparte. El rendimiento se compara con la cifra del gobierno cuando existe para los dos.${NOTA_FIN}</p>`;
  }

  /* ---------- Ficha de modelo ---------- */
  function competidores(m) {
    const base = m.precioDesde;
    return MODELOS
      .filter((x) => x.marca !== m.marca && x.tipo === m.tipo)
      .map((x) => ({ x, d: esNum(base) && esNum(x.precioDesde) ? Math.abs(Math.log(x.precioDesde / base)) : 9 }))
      .filter((o) => !esNum(base) || o.d <= Math.log(1.3))
      .sort((a, b) => a.d - b.d)
      .slice(0, 8)
      .map((o) => o.x);
  }

  function vistaModelo(id) {
    const m = POR_ID.get(id);
    if (!m) return '<div class="vacio"><h2>No encontramos ese modelo</h2><p><a href="#catalogo">Volver al catálogo</a></p></div>';
    const dentro = enComparacion(m.id);
    const fuente = urlOk(m.url_fuente); const ficha = urlOk(m.url_ficha);
    const rango = esNum(m.precioDesde)
      ? (m.precioHasta > m.precioDesde ? `<strong>${precio(m.precioDesde)} a ${precio(m.precioHasta)}</strong>` : `<strong>${precio(m.precioDesde)}</strong>`)
      : '<strong>Precio no publicado</strong>';
    const comp = competidores(m);
    const items = m.versiones.map((_, vi) => ({ m, vi }));
    return `
      <p class="migas"><a href="#catalogo">Catálogo</a> › ${esc(m.marca)} › ${esc(m.categoria || m.tipo)}</p>
      <section class="ficha-cab">
        <div class="ficha-img">${imagen(m)}</div>
        <div>
          <p class="sobre">${esc(m.marca)} · Modelo ${esc(m.anio)}</p>
          <h1 class="titulo">${esc(m.nombre)}</h1>
          <p class="ficha-precio">Precio de lista${desdeEspecial(m)}${rango}</p>
          <div class="etiquetas">
            <span class="etiqueta">${esc(m.categoria || m.tipo)}</span>
            ${m.motorizaciones.map((x) => `<span class="etiqueta">${esc(x)}</span>`).join('')}
            <span class="etiqueta">${plural(m.versiones.length, 'versión', 'versiones')}</span>
            ${m.garantia ? `<span class="etiqueta">Garantía: ${esc(m.garantia)}</span>` : ''}
          </div>
          <div class="ficha-acciones">
            <button class="btn acento ${dentro ? 'activo' : ''}" data-accion="alternar" data-id="${esc(m.id)}" aria-pressed="${dentro}">${dentro ? 'En la comparación ✓' : 'Agregar a la comparación'}</button>
            ${fuente ? `<a class="btn sec" href="${esc(fuente)}" target="_blank" rel="noopener noreferrer">Página oficial ↗</a>` : ''}
            ${ficha ? `<a class="btn sec" href="${esc(ficha)}" target="_blank" rel="noopener noreferrer">Ficha técnica ↗</a>` : ''}
          </div>
          <p class="nota-fuente">Datos tomados de la página oficial de ${esc(m.marca)} México el ${fecha(m.capturado)}.</p>
        </div>
      </section>

      <div class="seccion-tit">
        <h2>${m.versiones.length > 1 ? 'Versiones y ficha técnica' : 'Ficha técnica'}</h2>
        ${m.versiones.length > 1 ? `<label class="interruptor"><input type="checkbox" data-accion="solo-dif-modelo" ${estado.soloDifModelo ? 'checked' : ''}> Mostrar solo lo que cambia entre versiones</label>` : ''}
      </div>
      ${m.versiones.some((v) => esNum(v.precio)) ? panelFin() : ''}
      ${tablaComparativa(items, 'modelo', estado.soloDifModelo && m.versiones.length > 1)}
      <p class="leyenda">En equipamiento comparable, «No» significa que la ficha oficial indica que esa versión no lo trae; un guion (—), que la marca no lo publica.${NOTA_FIN}</p>

      ${comp.length ? `<section class="competencia">
        <div class="seccion-tit"><h2>Competencia directa</h2><span class="meta">${esc(m.tipo)} de otras marcas${esNum(m.precioDesde) ? ' con precio inicial parecido (±30%)' : ''}</span></div>
        <div class="rejilla">${comp.map(tarjeta).join('')}</div>
        <div class="ficha-acciones"><button class="btn" data-accion="comparar-competencia" data-id="${esc(m.id)}">Comparar contra los ${Math.min(3, comp.length)} más cercanos en precio</button>
          <button class="btn sec" data-accion="argumentar-competencia" data-id="${esc(m.id)}">Ver en qué gana contra ellos</button></div>
      </section>` : ''}`;
  }

  /* ---------- Comparador ---------- */
  function vistaComparar() {
    const items = estado.comparar.map((x) => ({ m: POR_ID.get(x.id), vi: x.vi })).filter((x) => x.m);
    const lleno = items.length >= MAX_COMPARAR;
    // Buscador con sugerencias: se escribe el nombre, la marca o el tipo y se toca una de las opciones.
    const agregarCtl = `<div class="agregar">
        <input id="agregar-buscar" type="search" autocomplete="off" role="combobox" aria-autocomplete="list" aria-expanded="false" aria-controls="agregar-lista"
          aria-label="Agregar vehículo" placeholder="${lleno ? `Máximo ${MAX_COMPARAR} vehículos` : '+ Agregar vehículo: escribe nombre o marca'}" ${lleno ? 'disabled' : ''}>
        <ul id="agregar-lista" role="listbox" aria-label="Sugerencias" hidden></ul></div>`;

    if (!items.length) {
      return `<h1 class="titulo">Comparar</h1>
        <div class="vacio"><h2>Aún no eliges vehículos</h2>
        <p>Agrega hasta ${MAX_COMPARAR} desde el <a href="#catalogo">catálogo</a> o elige uno aquí:</p>
        <div class="herramientas" style="justify-content:center">${agregarCtl}</div></div>`;
    }
    const enArg = estado.modoComparar === 'argumentos';
    const pestana = (modo, titulo) => `<button role="tab" aria-selected="${estado.modoComparar === modo}" data-accion="modo-comparar" data-modo="${modo}">${titulo}</button>`;
    return `
      <h1 class="titulo">${enArg ? 'Argumentario' : 'Comparativa lado a lado'}</h1>
      <p class="bajada">${enArg
    ? 'En qué gana tu vehículo contra cada rival y en qué gana el rival, con los datos que publican las marcas. El primero de la lista es el tuyo.'
    : 'Cambia la versión de cada vehículo en su columna. Las celdas en verde marcan el mejor valor de la fila.'}${ENMARCADA ? ' Para enviar esta vista, copia el enlace de la página estando aquí.' : ''}</p>
      <div class="pestanas" role="tablist" aria-label="Vista de la comparación">${pestana('tabla', 'Tabla comparativa')}${pestana('argumentos', 'Argumentario')}</div>
      <div class="herramientas">
        ${agregarCtl}
        ${enArg ? '' : `<label class="interruptor"><input type="checkbox" data-accion="solo-dif" ${estado.soloDif ? 'checked' : ''}> Solo diferencias</label>`}
        <span class="espacio"></span>
        ${ENMARCADA ? '' : `<button class="btn sec" data-accion="copiar">Copiar enlace</button>
        <button class="btn sec" data-accion="imprimir">Imprimir o guardar PDF</button>`}
        <button class="btn sec" data-accion="vaciar">Vaciar</button>
      </div>
      ${panelFin()}
      ${enArg ? vistaArgumentos(items) : `${tablaComparativa(items, 'comparador', estado.soloDif)}
      <p class="leyenda"><b>●</b> Mejor valor de la fila (menor precio, mayor potencia, mejor rendimiento, etc.). Un guion (—) indica que la página oficial no publica el dato. En equipamiento comparable, «No» significa que la ficha oficial indica que esa versión no lo trae.${NOTA_FIN}</p>`}`;
  }

  /* ---------- Bandeja, navegación y eventos ---------- */
  // Enlaces simples (solo letras, números y guiones) para que funcionen también en la página publicada.
  const enlaceComparar = () => `#${estado.modoComparar === 'argumentos' ? 'argumentario' : 'comparar'}${estado.comparar.map((x) => `--${x.id}-v${x.vi}`).join('')}`;
  const ENMARCADA = (() => { try { return window.self !== window.top; } catch { return true; } })();
  let silenciarCambio = false;

  function pintarBandeja(ruta) {
    const b = $('#bandeja'); const c = $('#cuenta');
    c.hidden = !estado.comparar.length;
    c.textContent = estado.comparar.length;
    if (!estado.comparar.length || ruta === 'comparar') { b.hidden = true; return; }
    b.hidden = false;
    b.innerHTML = `<div class="bandeja-items">${estado.comparar.map((x, i) => {
      const m = POR_ID.get(x.id);
      return `<span class="bandeja-item">${esc(conMarca(m))}<button data-accion="quitar-pos" data-pos="${i}" aria-label="Quitar ${esc(m.nombre)}">×</button></span>`;
    }).join('')}</div>
      <a class="btn acento" href="#comparar">Comparar ${estado.comparar.length > 1 ? `los ${estado.comparar.length}` : ''}</a>
      <button class="enlace-btn" data-accion="vaciar">Vaciar</button>`;
  }

  function ruta() {
    const h = location.hash.replace(/^#\/?/, '');
    if (h.startsWith('modelo-')) return { nombre: 'modelo', arg: h.slice(7) };
    if (h === 'comparar' || h.startsWith('comparar--')) return { nombre: 'comparar', modo: 'tabla', arg: h.slice(10) };
    if (h === 'argumentario' || h.startsWith('argumentario--')) return { nombre: 'comparar', modo: 'argumentos', arg: h.slice(14) };
    return { nombre: 'catalogo', arg: '' };
  }

  function render(conservarScroll) {
    const r = ruta();
    const vista = $('#vista');
    if (r.nombre === 'modelo') {
      const id = r.arg;
      vista.innerHTML = vistaModelo(id);
      const m = POR_ID.get(id);
      document.title = m ? `${conMarca(m)} ${m.anio} · Comparativa de vehículos` : 'Comparativa de vehículos';
    } else if (r.nombre === 'comparar') {
      // La selección y la pestaña solo se leen de la dirección al llegar por un enlace, no al repintar tras un cambio en pantalla.
      if (!conservarScroll) estado.modoComparar = r.modo;
      if (r.arg && !conservarScroll) {
        const sel = r.arg.split('--').filter(Boolean).map((t) => {
          const p = /^(.+)-v(\d+)$/.exec(t);
          return p ? { id: p[1], vi: Number(p[2]) } : { id: t, vi: 0 };
        });
        estado.comparar = limpiarSeleccion(sel);
        guardar();
      }
      // La dirección siempre refleja la comparación actual, así el enlace de la página sirve para compartirla.
      const destino = enlaceComparar();
      if (location.hash !== destino) { silenciarCambio = true; location.hash = destino; }
      vista.innerHTML = vistaComparar();
      // Deja a la vista el botón de la versión elegida cuando la tira de versiones no cabe.
      document.querySelectorAll('.versiones').forEach((g) => {
        const b = g.querySelector('[aria-pressed="true"]');
        if (b) g.scrollLeft = Math.max(0, b.offsetLeft - g.offsetLeft - 8);
      });
      document.title = `${estado.modoComparar === 'argumentos' ? 'Argumentario' : 'Comparar'} · Comparativa de vehículos`;
    } else {
      vista.innerHTML = vistaCatalogo();
      const o = $('#orden'); if (o) o.value = estado.orden;
      const g = $('#grupo'); if (g) g.value = estado.grupo;
      pintarResultados();
      document.title = 'Comparativa de vehículos · México 2026–2027';
    }
    document.querySelectorAll('.nav a').forEach((a) => a.classList.toggle('activo', a.dataset.nav === (r.nombre === 'comparar' ? 'comparar' : 'catalogo')));
    pintarBandeja(r.nombre);
    if (!conservarScroll) window.scrollTo(0, 0);
  }

  /* ---------- Sugerencias para agregar un vehículo ---------- */
  const MAX_SUGERENCIAS = 8;
  let sugerencias = [];
  let sugActiva = -1;
  function pintarSugerencias() {
    const caja = $('#agregar-buscar'); const ul = $('#agregar-lista');
    if (!caja || !ul) return;
    const terminos = terminosDe(caja.value);
    sugerencias = terminos.length ? MODELOS.filter((m) => encaja(m, terminos)).slice(0, MAX_SUGERENCIAS) : [];
    if (sugActiva >= sugerencias.length) sugActiva = sugerencias.length - 1;
    ul.innerHTML = sugerencias.length
      ? sugerencias.map((m, i) => `<li id="sug-${i}" role="option" aria-selected="${i === sugActiva}" class="sug${i === sugActiva ? ' activa' : ''}" data-accion="agregar-sug" data-id="${esc(m.id)}">
          <span class="sug-img">${imagen(m)}</span>
          <span class="sug-txt"><span><b>${esc(conMarca(m))}</b> ${esc(m.anio)}</span><small>${esc(m.tipo)}${esNum(m.precioDesde) ? ` · desde ${precio(m.precioDesde)}` : ''}</small></span></li>`).join('')
      : (terminos.length ? '<li class="sug-nada">Ningún modelo coincide. Prueba con otra palabra.</li>' : '');
    ul.hidden = !terminos.length;
    caja.setAttribute('aria-expanded', String(!ul.hidden));
    if (sugActiva >= 0) caja.setAttribute('aria-activedescendant', `sug-${sugActiva}`); else caja.removeAttribute('aria-activedescendant');
  }
  function cerrarSugerencias() {
    const ul = $('#agregar-lista'); const caja = $('#agregar-buscar');
    if (ul) ul.hidden = true;
    if (caja) caja.setAttribute('aria-expanded', 'false');
    sugActiva = -1;
  }
  function elegirSugerencia(id) {
    sugActiva = -1;
    if (agregar(id)) {
      render(true);
      const caja = $('#agregar-buscar');
      if (caja && !caja.disabled) caja.focus();
    }
  }

  // Tras un cambio en la selección: repinta sin perder la posición ni lo escrito en el buscador.
  function refrescar() {
    const r = ruta();
    if (r.nombre === 'catalogo') { pintarResultados(); pintarBandeja(r.nombre); } else render(true);
  }

  document.addEventListener('click', (e) => {
    if (!e.target.closest('.agregar')) cerrarSugerencias();
    const el = e.target.closest('[data-accion]');
    if (!el || el.tagName === 'SELECT' || el.tagName === 'INPUT') return;
    const { accion, id } = el.dataset;
    if (accion === 'agregar-sug') {
      elegirSugerencia(id);
    } else if (accion === 'cambiar-version') {
      const it = estado.comparar[Number(el.dataset.pos)];
      if (it) { it.vi = Number(el.dataset.vi); guardar(); render(true); }
    } else if (accion === 'chip') {
      const set = estado[el.dataset.clave]; const v = el.dataset.valor;
      if (set.has(v)) set.delete(v); else set.add(v);
      el.setAttribute('aria-pressed', set.has(v));
      pintarResultados();
    } else if (accion === 'limpiar') {
      Object.assign(estado, { q: '', rango: '' });
      ['marcas', 'tipos', 'motores', 'anios'].forEach((k) => estado[k].clear());
      render(true);
    } else if (accion === 'alternar') {
      if (enComparacion(id)) quitarModelo(id); else agregar(id);
      refrescar();
    } else if (accion === 'agregar-version') {
      const vi = Number(el.dataset.vi);
      const pos = estado.comparar.findIndex((x) => x.id === id && x.vi === vi);
      if (pos >= 0) quitarPos(pos); else agregar(id, vi);
      refrescar();
    } else if (accion === 'quitar-pos') {
      quitarPos(Number(el.dataset.pos));
      refrescar();
    } else if (accion === 'vaciar') {
      estado.comparar = []; guardar(); refrescar();
    } else if (accion === 'comparar-competencia') {
      const m = POR_ID.get(id);
      estado.comparar = [{ id, vi: versionBase(m) }, ...competidores(m).slice(0, 3).map((x) => ({ id: x.id, vi: versionBase(x) }))];
      guardar();
      location.hash = '#comparar';
    } else if (accion === 'argumentar-competencia') {
      const m = POR_ID.get(id);
      estado.comparar = [{ id, vi: versionBase(m) }, ...competidores(m).slice(0, 3).map((x) => ({ id: x.id, vi: versionBase(x) }))];
      guardar();
      location.hash = '#argumentario';
    } else if (accion === 'modo-comparar') {
      estado.modoComparar = el.dataset.modo === 'argumentos' ? 'argumentos' : 'tabla';
      render(true);
    } else if (accion === 'hacer-mio') {
      const [mio] = estado.comparar.splice(Number(el.dataset.pos), 1);
      if (mio) estado.comparar.unshift(mio);
      guardar();
      render(true);
    } else if (accion === 'copiar-arg') {
      const t = textosArgumentos[Number(el.dataset.pos)];
      (t && navigator.clipboard ? navigator.clipboard.writeText(t) : Promise.reject(new Error('sin portapapeles')))
        .then(() => avisar('Argumentos copiados. Pégalos en un mensaje o en tus notas.'))
        .catch(() => avisar('No se pudo copiar el texto.'));
    } else if (accion === 'copiar') {
      const url = location.href.replace(/#.*$/, '') + enlaceComparar();
      (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject(new Error('sin portapapeles')))
        .then(() => avisar('Enlace copiado. Quien lo abra verá esta misma comparación.'))
        .catch(() => avisar('No se pudo copiar. Copia la dirección desde la barra del navegador.'));
    } else if (accion === 'imprimir') {
      window.print();
    }
  });

  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.id === 'rango') { estado.rango = el.value; pintarResultados(); }
    else if (el.id === 'orden') { estado.orden = el.value; pintarResultados(); }
    else if (el.id === 'grupo') { estado.grupo = el.value; pintarResultados(); }
    else if (el.dataset.accion === 'fin') {
      const campo = el.dataset.campo;
      estado.fin = limpiarFin({ ...estado.fin, [campo]: campo === 'iva' ? el.checked : el.value });
      guardarFin();
      render(true);
    }
    else if (el.dataset.accion === 'solo-dif') { estado.soloDif = el.checked; render(true); }
    else if (el.dataset.accion === 'solo-dif-modelo') { estado.soloDifModelo = el.checked; render(true); }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'buscar') { estado.q = e.target.value; pintarResultados(); }
    else if (e.target.id === 'agregar-buscar') { sugActiva = -1; pintarSugerencias(); }
  });

  // Teclado en el buscador de agregar: flechas para moverse, Intro para elegir, Esc para cerrar.
  document.addEventListener('keydown', (e) => {
    if (e.target.id !== 'agregar-buscar') return;
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      if (!sugerencias.length) return;
      e.preventDefault();
      const paso = e.key === 'ArrowDown' ? 1 : -1;
      sugActiva = (sugActiva + paso + sugerencias.length) % sugerencias.length;
      pintarSugerencias();
    } else if (e.key === 'Enter') {
      const m = sugerencias[sugActiva >= 0 ? sugActiva : 0];
      if (m) { e.preventDefault(); elegirSugerencia(m.id); }
    } else if (e.key === 'Escape') {
      cerrarSugerencias();
    }
  });

  // Recuerda si el panel de financiamiento está abierto, para que no se cierre al recalcular.
  document.addEventListener('toggle', (e) => {
    if (e.target.classList && e.target.classList.contains('fin-mas')) estado.finAbierto = e.target.open;
  }, true);

  // Si una imagen oficial no carga, se muestra la silueta en su lugar.
  document.addEventListener('error', (e) => {
    const img = e.target;
    if (img.tagName === 'IMG' && img.parentElement) img.outerHTML = SILUETA;
  }, true);

  window.addEventListener('hashchange', () => {
    if (silenciarCambio) { silenciarCambio = false; return; }
    render(false);
  });

  const pie = $('#pie-fuentes');
  if (pie && MARCAS.length) {
    pie.innerHTML = `Fuentes: ${MARCAS.map((b) => {
      const u = urlOk(b.sitio);
      return `${u ? `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${esc(b.marca)}</a>` : esc(b.marca)} (${fecha(b.capturado)})`;
    }).join(' · ')}.`;
  }

  const g = window.FUENTE_GOBIERNO;
  if (pie && g && urlOk(g.url)) {
    const p = document.createElement('p');
    p.innerHTML = `Rendimiento según el gobierno: <a href="${esc(g.url)}" target="_blank" rel="noopener noreferrer">${esc(g.nombre)}</a>, consultado el ${fecha(g.capturado)}. Son valores de prueba de laboratorio, iguales en método para todas las marcas y no ajustados al uso real. Algunas marcas publican esta misma cifra y otras una ajustada, más baja; por eso el rendimiento de gobierno solo debe compararse contra el de gobierno de otro vehículo. No todos los modelos aparecen en el catálogo oficial y solo se muestra cuando el registro corresponde al mismo año modelo y a la misma versión.`;
    pie.after(p);
  }

  if (pie && avisoActualizacion()) {
    const p = document.createElement('p');
    p.innerHTML = `<b>${avisoActualizacion()}</b>`;
    pie.before(p);
  }

  const ll = window.FUENTE_LLAMADOS;
  if (pie && ll && urlOk(ll.url)) {
    const p = document.createElement('p');
    p.innerHTML = `Llamados a revisión: <a href="${esc(ll.url)}" target="_blank" rel="noopener noreferrer">${esc(ll.nombre)}</a>, consultada el ${fecha(ll.capturado)}. Se muestran las alertas automotrices de 2026 que abarcan el mismo modelo y año. La reparación de un llamado a revisión se hace en la agencia autorizada; para saber si un auto en particular está incluido, consulta su número de serie (NIV) en el buscador de la marca. Los buscadores son de los sitios oficiales de cada marca.`;
    (document.querySelector('#pie-fuentes ~ p:last-of-type') || pie).after(p);
  }

  render(false);
})();
