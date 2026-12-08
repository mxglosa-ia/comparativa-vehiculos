(() => {
  'use strict';

  /* ---------- Utilidades ---------- */
  const ORDEN_MARCAS = ['Toyota', 'Honda', 'BYD', 'Chevrolet', 'Nissan', 'Geely', 'Chirey'];
  const TIPOS = ['Autos', 'SUVs y crossovers', 'Pickups', 'Vans, minivans y comerciales', 'Deportivos', 'Electrificados', 'Otros'];
  const MOTORIZACIONES = ['Gasolina', 'Diésel', 'Híbrido', 'Híbrido enchufable', 'Eléctrico'];
  const MAX_COMPARAR = 4;
  const CLAVE = 'comparativa.seleccion';

  const $ = (s, r = document) => r.querySelector(s);
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  const urlOk = (u) => (typeof u === 'string' && /^https?:\/\//i.test(u) ? u : null);
  const esNum = (n) => typeof n === 'number' && Number.isFinite(n);
  const fNum = new Intl.NumberFormat('es-MX', { maximumFractionDigits: 1 });
  const fMXN = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 0 });
  const precio = (n) => (esNum(n) ? fMXN.format(n) : 'Precio no publicado');
  const plural = (n, uno, varios) => `${n} ${n === 1 ? uno : varios}`;
  const fecha = (iso) => {
    const d = new Date(`${iso}T12:00:00`);
    return Number.isNaN(d.getTime()) ? esc(iso) : d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' });
  };

  const SILUETA = '<span class="sin-img" aria-hidden="true"><svg viewBox="0 0 120 48" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M6 34h8m22 0h46m22 0h10V25c0-3-2-5-5-5l-17-3-12-10c-2-1-4-2-6-2H45c-3 0-5 1-7 3L28 18l-17 3c-3 1-5 3-5 6v7"/><circle cx="25" cy="35" r="8"/><circle cx="93" cy="35" r="8"/></svg></span>';
  const imagen = (m) => {
    const u = window.SIN_FOTOS ? null : urlOk(m.imagen);
    return u ? `<img src="${esc(u)}" alt="${esc(`${m.marca} ${m.nombre} ${m.anio}`)}" loading="lazy" referrerpolicy="no-referrer">` : SILUETA;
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
        tipo: TIPOS.includes(m.tipo) ? m.tipo : tipoComun(m.categoria),
        precioDesde: precios.length ? Math.min(...precios) : null,
        precioHasta: precios.length ? Math.max(...precios) : null,
        potMax: potencias.length ? Math.max(...potencias) : null,
        motorizaciones: [...new Set(versiones.map((v) => v.specs.tipo_motorizacion).filter(Boolean))],
        ordenCat: (b.categorias || []).indexOf(m.categoria),
        busca: norm([b.marca, m.nombre, m.anio, m.categoria, ...versiones.map((v) => v.nombre)].join(' ')),
      };
      MODELOS.push(mod);
      POR_ID.set(String(m.id), mod);
    }
  }

  const ESPECIAL = ' <span class="marca-esp" title="La marca no publica precio de lista para esta versión; este es el único precio que muestra su página.">precio especial</span>';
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

  function filtrar() {
    const terminos = norm(estado.q).split(/\s+/).filter(Boolean);
    const [min, max] = estado.rango ? estado.rango.split('-').map((x) => (x === '' ? Infinity : Number(x))) : [null, null];
    return MODELOS.filter((m) => {
      if (estado.marcas.size && !estado.marcas.has(m.marca)) return false;
      if (estado.tipos.size && !estado.tipos.has(m.tipo)) return false;
      if (estado.anios.size && !estado.anios.has(String(m.anio))) return false;
      if (estado.motores.size && !m.motorizaciones.some((x) => estado.motores.has(x))) return false;
      if (estado.rango && !m.versiones.some((v) => esNum(v.precio) && v.precio >= min && v.precio <= max)) return false;
      return terminos.every((t) => m.busca.includes(t));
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
      <p class="bajada">${plural(MODELOS.length, 'modelo', 'modelos')} de ${marcas.join(', ')}, con las versiones, precios de lista y fichas técnicas que publica cada marca en su página oficial. Elige hasta ${MAX_COMPARAR} para compararlos lado a lado.</p>
      <section class="filtros" aria-label="Filtros">
        <div class="filtros-fila">
          <input class="buscar" id="buscar" type="search" placeholder="Buscar por marca, modelo o versión" value="${esc(estado.q)}" aria-label="Buscar">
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

  // [clave, etiqueta, formato, criterio de "mejor"]
  const SECCIONES = [
    ['Motor y desempeño', [
      ['tipo_motorizacion', 'Motorización', texto],
      ['motor', 'Motor', texto],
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
      return `<tr${clase ? ` class="${clase}"` : ''}><th scope="row">${esc(etq)}</th>${valores.map((v, i) => (vacio(v)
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

    for (const [titulo, campos] of SECCIONES) {
      const filas = campos.map(([clave, etq, fmt, criterio]) => fila(etq, vs.map((v) => v.specs[clave]), fmt, criterio, null, clave)).join('');
      if (filas) cuerpo += `<tr class="sec"><th colspan="${n + 1}">${esc(titulo)}</th></tr>${filas}`;
      if (titulo === 'Consumo y autonomía') cuerpo += seccionGobierno();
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
      const selector = m.versiones.length > 1
        ? `<select data-accion="cambiar-version" data-pos="${pos}" aria-label="Versión de ${esc(m.nombre)}">${m.versiones.map((x, i) => `<option value="${i}" ${i === it.vi ? 'selected' : ''}>${esc(x.nombre)}</option>`).join('')}</select>`
        : `<span class="col-version">${esc(v.nombre)}</span>`;
      return `<th scope="col">
        <div class="col-img">${imagen(m)}</div>
        <span class="col-marca">${esc(m.marca)} · ${esc(m.anio)}</span>
        <a class="col-modelo" href="#modelo-${esc(m.id)}">${esc(m.nombre)}</a>
        <div class="col-ctl">${selector}<button class="btn sec mini" data-accion="quitar-pos" data-pos="${pos}" aria-label="Quitar ${esc(m.nombre)} de la comparación">Quitar</button></div>
      </th>`;
    }).join('');

    return `<div class="tabla-caja"><table class="comp"><thead><tr><th>${comparar ? 'Vehículo' : 'Versión'}</th>${cabeza}</tr></thead><tbody>${cuerpo}</tbody></table></div>${hayFuentes ? '<p class="leyenda">Las etiquetas <span class="fte fte-manual">Manual</span> <span class="fte fte-catalogo">Catálogo</span> <span class="fte fte-sitio">Sitio oficial</span> marcan datos que no vienen de la ficha técnica sino de otro documento del sitio oficial de la marca. El detalle de cada fuente está al final de la tabla.</p>' : ''}`;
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
      ${tablaComparativa(items, 'modelo', estado.soloDifModelo && m.versiones.length > 1)}

      ${comp.length ? `<section class="competencia">
        <div class="seccion-tit"><h2>Competencia directa</h2><span class="meta">${esc(m.tipo)} de otras marcas${esNum(m.precioDesde) ? ' con precio inicial parecido (±30%)' : ''}</span></div>
        <div class="rejilla">${comp.map(tarjeta).join('')}</div>
        <div class="ficha-acciones"><button class="btn" data-accion="comparar-competencia" data-id="${esc(m.id)}">Comparar contra los ${Math.min(3, comp.length)} más cercanos en precio</button></div>
      </section>` : ''}`;
  }

  /* ---------- Comparador ---------- */
  function vistaComparar() {
    const items = estado.comparar.map((x) => ({ m: POR_ID.get(x.id), vi: x.vi })).filter((x) => x.m);
    const opciones = MARCAS.map((b) => {
      const ms = MODELOS.filter((m) => m.marca === b.marca).sort((a, c) => a.nombre.localeCompare(c.nombre, 'es'));
      return ms.length ? `<optgroup label="${esc(b.marca)}">${ms.map((m) => `<option value="${esc(m.id)}">${esc(m.nombre)} ${esc(m.anio)}${esNum(m.precioDesde) ? ` · desde ${precio(m.precioDesde)}` : ''}</option>`).join('')}</optgroup>` : '';
    }).join('');
    const lleno = items.length >= MAX_COMPARAR;
    const agregarCtl = `<select id="agregar-modelo" aria-label="Agregar vehículo" ${lleno ? 'disabled' : ''}>
        <option value="">${lleno ? `Máximo ${MAX_COMPARAR} vehículos` : '+ Agregar vehículo…'}</option>${opciones}</select>`;

    if (!items.length) {
      return `<h1 class="titulo">Comparar</h1>
        <div class="vacio"><h2>Aún no eliges vehículos</h2>
        <p>Agrega hasta ${MAX_COMPARAR} desde el <a href="#catalogo">catálogo</a> o elige uno aquí:</p>
        <div class="herramientas" style="justify-content:center">${agregarCtl}</div></div>`;
    }
    return `
      <h1 class="titulo">Comparativa lado a lado</h1>
      <p class="bajada">Cambia la versión de cada vehículo en su columna. Las celdas en verde marcan el mejor valor de la fila.${ENMARCADA ? ' Para enviar esta comparación, copia el enlace de la página estando aquí.' : ''}</p>
      <div class="herramientas">
        ${agregarCtl}
        <label class="interruptor"><input type="checkbox" data-accion="solo-dif" ${estado.soloDif ? 'checked' : ''}> Solo diferencias</label>
        <span class="espacio"></span>
        ${ENMARCADA ? '' : `<button class="btn sec" data-accion="copiar">Copiar enlace</button>
        <button class="btn sec" data-accion="imprimir">Imprimir o guardar PDF</button>`}
        <button class="btn sec" data-accion="vaciar">Vaciar</button>
      </div>
      ${tablaComparativa(items, 'comparador', estado.soloDif)}
      <p class="leyenda"><b>●</b> Mejor valor de la fila (menor precio, mayor potencia, mejor rendimiento, etc.). Un guion (—) indica que la página oficial no publica el dato.</p>`;
  }

  /* ---------- Bandeja, navegación y eventos ---------- */
  // Enlaces simples (solo letras, números y guiones) para que funcionen también en la página publicada.
  const enlaceComparar = () => `#comparar${estado.comparar.map((x) => `--${x.id}-v${x.vi}`).join('')}`;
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
      return `<span class="bandeja-item">${esc(m.marca)} ${esc(m.nombre)}<button data-accion="quitar-pos" data-pos="${i}" aria-label="Quitar ${esc(m.nombre)}">×</button></span>`;
    }).join('')}</div>
      <a class="btn acento" href="#comparar">Comparar ${estado.comparar.length > 1 ? `los ${estado.comparar.length}` : ''}</a>
      <button class="enlace-btn" data-accion="vaciar">Vaciar</button>`;
  }

  function ruta() {
    const h = location.hash.replace(/^#\/?/, '');
    if (h.startsWith('modelo-')) return { nombre: 'modelo', arg: h.slice(7) };
    if (h === 'comparar' || h.startsWith('comparar--')) return { nombre: 'comparar', arg: h.slice(10) };
    return { nombre: 'catalogo', arg: '' };
  }

  function render(conservarScroll) {
    const r = ruta();
    const vista = $('#vista');
    if (r.nombre === 'modelo') {
      const id = r.arg;
      vista.innerHTML = vistaModelo(id);
      const m = POR_ID.get(id);
      document.title = m ? `${m.marca} ${m.nombre} ${m.anio} · Comparativa de vehículos` : 'Comparativa de vehículos';
    } else if (r.nombre === 'comparar') {
      // La selección solo se lee de la dirección al llegar por un enlace, no al repintar tras un cambio en pantalla.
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
      document.title = 'Comparar · Comparativa de vehículos';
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

  // Tras un cambio en la selección: repinta sin perder la posición ni lo escrito en el buscador.
  function refrescar() {
    const r = ruta();
    if (r.nombre === 'catalogo') { pintarResultados(); pintarBandeja(r.nombre); } else render(true);
  }

  document.addEventListener('click', (e) => {
    const el = e.target.closest('[data-accion]');
    if (!el || el.tagName === 'SELECT' || el.tagName === 'INPUT') return;
    const { accion, id } = el.dataset;
    if (accion === 'chip') {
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
    else if (el.id === 'agregar-modelo') { if (el.value) { agregar(el.value); render(true); } }
    else if (el.dataset.accion === 'cambiar-version') { estado.comparar[Number(el.dataset.pos)].vi = Number(el.value); guardar(); render(true); }
    else if (el.dataset.accion === 'solo-dif') { estado.soloDif = el.checked; render(true); }
    else if (el.dataset.accion === 'solo-dif-modelo') { estado.soloDifModelo = el.checked; render(true); }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id === 'buscar') { estado.q = e.target.value; pintarResultados(); }
  });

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

  render(false);
})();
