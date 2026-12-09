// Junta los archivos data/<marca>.json en data/catalogo.js, que es lo que lee la app.
// Uso: node tools/armar-catalogo.mjs
import { mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const carpeta = join(raiz, 'data');
const MOTORIZACIONES = ['Gasolina', 'Diésel', 'Híbrido', 'Híbrido enchufable', 'Eléctrico'];
const TRACCIONES = ['Delantera', 'Trasera', '4x4', 'AWD'];
const NUMERICOS = ['cilindrada_l', 'potencia_hp', 'torque_lbpie', 'rendimiento_ciudad_kml', 'rendimiento_carretera_kml',
  'rendimiento_combinado_kml', 'bateria_kwh', 'autonomia_km', 'autonomia_total_km', 'aceleracion_0_100_s', 'largo_mm', 'ancho_mm', 'alto_mm',
  'distancia_ejes_mm', 'altura_piso_mm', 'peso_kg', 'cajuela_l', 'tanque_l', 'pasajeros', 'capacidad_carga_kg',
  'capacidad_arrastre_kg', 'bolsas_aire'];

const TIPOS = ['Autos', 'SUVs y crossovers', 'Pickups', 'Vans, minivans y comerciales', 'Deportivos'];
let tipos = {};
try { tipos = JSON.parse(readFileSync(join(carpeta, '_tipos.json'), 'utf8')); } catch { /* sin clasificación propia */ }

// Lista fija de equipamiento comparable (sí / no / no publicado), igual para todas las marcas.
let equipo = [];
try { equipo = JSON.parse(readFileSync(join(carpeta, '_equipo.json'), 'utf8')).grupos ?? []; } catch { /* sin lista de equipamiento */ }
const CLAVES_EQUIPO = new Set(equipo.flatMap((g) => g.items.map((i) => i.clave)));

const avisos = [];
const errores = [];
const catalogo = [];
const ids = new Set();

for (const archivo of readdirSync(carpeta).filter((f) => f.endsWith('.json') && !f.startsWith('_')).sort()) {
  let marca;
  try {
    marca = JSON.parse(readFileSync(join(carpeta, archivo), 'utf8').replace(/^\uFEFF/, ''));
  } catch (e) {
    errores.push(`${archivo}: no es JSON válido (${e.message})`);
    continue;
  }
  if (!marca.marca || !Array.isArray(marca.modelos)) { errores.push(`${archivo}: falta "marca" o "modelos"`); continue; }

  const modelos = [];
  for (const m of marca.modelos) {
    const donde = `${archivo} › ${m.nombre ?? m.id}`;
    if (!m.id || !m.nombre) { errores.push(`${donde}: falta id o nombre`); continue; }
    if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(m.id) || /-v\d+$/.test(m.id)) { errores.push(`${donde}: id no válido (${m.id}); usa solo minúsculas, números y guiones simples, sin terminar en -v<número>`); continue; }
    if (ids.has(m.id)) { errores.push(`${donde}: id repetido (${m.id})`); continue; }
    if (![2026, 2027].includes(m.anio)) { avisos.push(`${donde}: año modelo ${m.anio} fuera de 2026-2027, se omite`); continue; }
    ids.add(m.id);
    if (tipos[m.id]) {
      if (TIPOS.includes(tipos[m.id])) m.tipo = tipos[m.id]; else avisos.push(`${donde}: tipo no reconocido en _tipos.json ("${tipos[m.id]}")`);
    }
    if (!m.categoria) avisos.push(`${donde}: sin categoría`);
    if (!Array.isArray(m.versiones) || !m.versiones.length) avisos.push(`${donde}: sin versiones`);
    for (const v of m.versiones ?? []) {
      const s = (v.specs ??= {});
      if (v.precio != null && !(Number.isFinite(v.precio) && v.precio > 50000)) { avisos.push(`${donde} › ${v.nombre}: precio dudoso (${v.precio}), se deja sin precio`); v.precio = null; }
      if (v.precio == null) avisos.push(`${donde} › ${v.nombre}: sin precio`);
      if (s.tipo_motorizacion != null && !MOTORIZACIONES.includes(s.tipo_motorizacion)) avisos.push(`${donde} › ${v.nombre}: motorización no reconocida "${s.tipo_motorizacion}"`);
      if (s.traccion != null && !TRACCIONES.includes(s.traccion)) avisos.push(`${donde} › ${v.nombre}: tracción no reconocida "${s.traccion}"`);
      if (s.equipo != null) {
        const limpio = {};
        for (const [k, val] of Object.entries(typeof s.equipo === 'object' ? s.equipo : {})) {
          if (CLAVES_EQUIPO.has(k) && (val === true || val === false)) limpio[k] = val;
          else if (val != null) avisos.push(`${donde} › ${v.nombre}: equipo.${k} no válido (${JSON.stringify(val)}), se omite`);
        }
        if (Object.keys(limpio).length) s.equipo = limpio; else delete s.equipo;
      }
      for (const k of NUMERICOS) {
        if (s[k] != null && !Number.isFinite(s[k])) { avisos.push(`${donde} › ${v.nombre}: ${k} no es número (${JSON.stringify(s[k])}), se deja vacío`); s[k] = null; }
      }
    }
    modelos.push(m);
  }
  catalogo.push({ ...marca, modelos, _archivo: archivo });
}

// Una marca puede venir en varios archivos (por ejemplo volkswagen.json y volkswagen-comerciales.json, que son dos sitios
// oficiales). Se unen en una sola: manda el archivo de nombre más corto y los demás agregan sus modelos y categorías.
for (const b of [...catalogo]) {
  const principal = catalogo.filter((x) => x.marca === b.marca).sort((x, y) => x._archivo.length - y._archivo.length)[0];
  if (principal === b) continue;
  principal.modelos.push(...b.modelos);
  principal.categorias = [...new Set([...(principal.categorias ?? []), ...(b.categorias ?? [])])];
  catalogo.splice(catalogo.indexOf(b), 1);
}
for (const b of catalogo) delete b._archivo;

// Rendimiento del catálogo oficial de gobierno (CONUEE), cruzado por versión en data/_gobierno_cruce.json, que también cita la fuente.
// Solo se aplican los cruces de confianza alta y del mismo año modelo.
let fuenteGobierno = null;
try {
  const cruce = JSON.parse(readFileSync(join(carpeta, '_gobierno_cruce.json'), 'utf8'));
  const porId = new Map(catalogo.flatMap((b) => b.modelos.map((m) => [m.id, m])));
  const num = (x) => (Number.isFinite(x) ? x : null);
  let aplicados = 0;
  for (const c of cruce.cruces ?? []) {
    const m = porId.get(c.id);
    const v = m?.versiones?.find((x) => x.nombre === c.version);
    if (!v) { avisos.push(`_gobierno_cruce.json: no existe ${c.id} › ${c.version}`); continue; }
    if (c.confianza !== 'alta' || c.anio !== m.anio) continue;
    const g = { ciudad: num(c.ciudad), carretera: num(c.carretera), combinado: num(c.combinado), registro: c.registro, anio: c.anio, url: c.url };
    if (g.ciudad == null && g.carretera == null && g.combinado == null) continue;
    v.gobierno = g;
    aplicados++;
  }
  if (aplicados) fuenteGobierno = { nombre: cruce.fuente?.nombre, url: cruce.fuente?.url, capturado: cruce.fuente?.capturado };
  console.log(`Rendimiento de gobierno aplicado a ${aplicados} versiones.`);
} catch (e) {
  if (e.code !== 'ENOENT') errores.push(`Rendimiento de gobierno: ${e.message}`);
}
// Llamados a revisión de Profeco (data/_llamados.json): cada alerta dice a qué modelos del catálogo aplica, y cada marca
// puede tener el enlace a su buscador por NIV. Van en sección aparte, con la fuente declarada.
let fuenteLlamados = null;
try {
  const ll = JSON.parse(readFileSync(join(carpeta, '_llamados.json'), 'utf8'));
  const porId = new Map(catalogo.flatMap((b) => b.modelos.map((m) => [m.id, m])));
  for (const [marca, bus] of Object.entries(ll.buscadores ?? {})) {
    const b = catalogo.find((x) => x.marca === marca);
    if (!b) { avisos.push(`_llamados.json: no existe la marca ${marca}`); continue; }
    if (bus?.url) b.buscador_niv = { url: bus.url, detalle: bus.detalle ?? null };
  }
  let aplicadas = 0;
  for (const a of ll.alertas ?? []) {
    const datos = { numero: a.numero, fecha: a.fecha, afecta: a.afecta, falla: a.falla, remedio: a.remedio, url: a.url };
    for (const id of a.modelos ?? []) {
      const m = porId.get(id);
      if (!m) { avisos.push(`_llamados.json: alerta ${a.numero} cita un modelo que no existe (${id})`); continue; }
      (m.llamados ??= []).push(datos);
      aplicadas++;
    }
  }
  fuenteLlamados = { nombre: ll.fuente?.nombre, url: ll.fuente?.url, capturado: ll.fuente?.capturado };
  console.log(`Llamados a revisión aplicados a ${aplicadas} modelos.`);
} catch (e) {
  if (e.code !== 'ENOENT') errores.push(`Llamados a revisión: ${e.message}`);
}

// Fecha de la última revisión y de la próxima actualización, que la página muestra al público.
let actualizacion = null;
try {
  const a = JSON.parse(readFileSync(join(carpeta, '_actualizacion.json'), 'utf8'));
  const iso = /^\d{4}-\d{2}-\d{2}$/;
  if (!iso.test(a.ultima ?? '') || !iso.test(a.proxima ?? '')) errores.push('_actualizacion.json: «ultima» y «proxima» deben ser fechas AAAA-MM-DD');
  else if (a.proxima <= a.ultima) errores.push('_actualizacion.json: «proxima» debe ser posterior a «ultima»');
  else actualizacion = { ultima: a.ultima, proxima: a.proxima };
} catch (e) {
  if (e.code !== 'ENOENT') errores.push(`Actualización: ${e.message}`);
}

const seguro = (x) => JSON.stringify(x).split('<').join(String.fromCharCode(92) + 'u003c');
const extras = `window.FUENTE_GOBIERNO = ${seguro(fuenteGobierno)};
window.FUENTE_LLAMADOS = ${seguro(fuenteLlamados)};
window.ACTUALIZACION = ${seguro(actualizacion)};
window.EQUIPO = ${seguro(equipo)};`;

const salida = `// Generado por tools/armar-catalogo.mjs. No editar a mano: edita data/<marca>.json y vuelve a generar.\nwindow.CATALOGO = ${JSON.stringify(catalogo)};\n${extras}\n`;
writeFileSync(join(carpeta, 'catalogo.js'), salida, 'utf8');

// Versión para compartir: toda la app (estilos, programa y datos) en un solo archivo HTML.
const cierre = (texto) => texto.replace(/<\/(script|style)/gi, '<\\/$1');
const datos = `window.CATALOGO = ${seguro(catalogo)};\n${extras}`;
const piezas = [
  ['<link rel="stylesheet" href="css/estilos.css">', `<style>\n${cierre(readFileSync(join(raiz, 'css', 'estilos.css'), 'utf8'))}\n</style>`],
  ['<script src="data/catalogo.js"></script>', `<script>${datos}</script>`],
  ['<script src="js/app.js"></script>', `<script>\n${cierre(readFileSync(join(raiz, 'js', 'app.js'), 'utf8'))}\n</script>`],
];
let pagina = readFileSync(join(raiz, 'index.html'), 'utf8');
for (const [marca, reemplazo] of piezas) {
  if (!pagina.includes(marca)) { errores.push(`index.html: no se encontró ${marca}; no se generó la versión para compartir`); pagina = null; break; }
  pagina = pagina.split(marca).join(reemplazo);
}
if (pagina) {
  mkdirSync(join(raiz, 'compartir'), { recursive: true });
  writeFileSync(join(raiz, 'compartir', 'comparativa-vehiculos.html'), pagina, 'utf8');
}

// Portada para la página publicada: igual a index.html, pero sin fotos (ese servicio no carga imágenes de otros sitios).
const ancla = '<script src="data/catalogo.js"></script>';
const portada = readFileSync(join(raiz, 'index.html'), 'utf8');
if (portada.includes(ancla)) {
  mkdirSync(join(raiz, 'publicar'), { recursive: true });
  writeFileSync(join(raiz, 'publicar', 'index.html'), portada.split(ancla).join(`<script>window.SIN_FOTOS = true;</script>\n  ${ancla}`), 'utf8');
}

for (const b of catalogo) {
  const versiones = b.modelos.reduce((n, m) => n + (m.versiones?.length ?? 0), 0);
  console.log(`${b.marca.padEnd(10)} ${String(b.modelos.length).padStart(3)} modelos  ${String(versiones).padStart(4)} versiones  (${b.capturado})`);
}
if (avisos.length) console.log(`\nAvisos (${avisos.length}):\n- ${avisos.join('\n- ')}`);
if (errores.length) { console.error(`\nErrores (${errores.length}):\n- ${errores.join('\n- ')}`); process.exitCode = 1; }
