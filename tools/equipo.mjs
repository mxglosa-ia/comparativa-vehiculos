// Equipamiento comparable (sí / no / no publicado) con la lista fija de data/_equipo.json.
//
//   node tools/equipo.mjs revisar <archivo.json>      valida un archivo de captura y muestra su cobertura
//   node tools/equipo.mjs aplicar <archivo.json> ...  valida y escribe specs.equipo en data/<marca>.json
//   node tools/equipo.mjs cobertura                   cobertura actual de todas las marcas
//
// Archivo de captura:
// { "marca": "toyota",
//   "modelos": { "<id del modelo>": {
//       "documento": "https://... (ficha oficial usada)",
//       "versiones": { "<nombre exacto de la versión>": { "frenado_autonomo": true, "hud": false } },
//       "dudas": "texto opcional" } } }
import { readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const datos = join(raiz, 'data');
const lista = JSON.parse(readFileSync(join(datos, '_equipo.json'), 'utf8'));
const CLAVES = lista.grupos.flatMap((g) => g.items.map((i) => i.clave));
const [modo, ...archivos] = process.argv.slice(2);

const leerMarca = (marca) => {
  const ruta = join(datos, `${marca}.json`);
  const texto = readFileSync(ruta, 'utf8');
  return { ruta, texto, d: JSON.parse(texto) };
};

function cobertura(nombre, modelos) {
  let versiones = 0; let si = 0; let no = 0;
  const sinDato = [];
  for (const m of modelos) for (const v of m.versiones) {
    versiones++;
    const e = v.specs?.equipo ?? {};
    const s = CLAVES.filter((k) => e[k] === true).length; const n = CLAVES.filter((k) => e[k] === false).length;
    si += s; no += n;
    if (!s && !n) sinDato.push(`${m.id} › ${v.nombre}`);
  }
  const total = versiones * CLAVES.length || 1;
  console.log(`${nombre.padEnd(10)} ${String(versiones).padStart(3)} versiones · sí ${Math.round((si / total) * 100)}% · no ${Math.round((no / total) * 100)}% · sin publicar ${Math.round(((total - si - no) / total) * 100)}%${sinDato.length ? ` · ${sinDato.length} versiones sin ningún dato` : ''}`);
  return sinDato;
}

if (modo === 'cobertura') {
  for (const f of readdirSync(datos).filter((x) => x.endsWith('.json') && !x.startsWith('_')).sort()) {
    const { d } = leerMarca(f.replace(/\.json$/, ''));
    cobertura(d.marca, d.modelos);
  }
  process.exit(0);
}

if ((modo !== 'revisar' && modo !== 'aplicar') || !archivos.length) {
  console.error('Uso: node tools/equipo.mjs revisar|aplicar <archivo.json> [...]   |   node tools/equipo.mjs cobertura');
  process.exit(1);
}

let fallos = 0;
for (const archivo of archivos) {
  const captura = JSON.parse(readFileSync(archivo, 'utf8'));
  const errores = [];
  if (!/^[a-z]+$/.test(captura.marca ?? '')) errores.push('falta "marca" (nombre del archivo de datos, por ejemplo "toyota")');
  let marca;
  try { marca = leerMarca(captura.marca); } catch { errores.push(`no existe data/${captura.marca}.json`); }
  const porId = new Map((marca?.d.modelos ?? []).map((m) => [m.id, m]));
  const hechas = [];
  for (const [id, mod] of Object.entries(captura.modelos ?? {})) {
    const m = porId.get(id);
    if (!m) { errores.push(`modelo desconocido: ${id}`); continue; }
    if (typeof mod.documento !== 'string' || !/^https:\/\//.test(mod.documento)) errores.push(`${id}: falta "documento" (URL https de la ficha oficial usada)`);
    for (const [nombre, eq] of Object.entries(mod.versiones ?? {})) {
      const v = m.versiones.find((x) => x.nombre === nombre);
      if (!v) { errores.push(`${id}: versión desconocida «${nombre}» (válidas: ${m.versiones.map((x) => x.nombre).join(' | ')})`); continue; }
      const limpio = {};
      for (const [k, val] of Object.entries(eq ?? {})) {
        if (!CLAVES.includes(k)) { errores.push(`${id} › ${nombre}: clave desconocida «${k}»`); continue; }
        if (val === true || val === false) limpio[k] = val;
        else if (val != null) errores.push(`${id} › ${nombre} › ${k}: debe ser true, false o null`);
      }
      if (limpio.camara_360 === true && limpio.camara_reversa === false) errores.push(`${id} › ${nombre}: cámara de 360° sin cámara de reversa`);
      if (limpio.clima_bizona === true && limpio.clima_automatico === false) errores.push(`${id} › ${nombre}: climatizador de dos zonas sin aire automático`);
      hechas.push({ v, limpio, ordenado: Object.fromEntries(CLAVES.filter((k) => k in limpio).map((k) => [k, limpio[k]])) });
    }
  }
  console.log(`\n${archivo}`);
  if (errores.length) { fallos++; errores.forEach((e) => console.log(`  ERROR ${e}`)); continue; }
  const faltan = marca.d.modelos.flatMap((m) => m.versiones.filter((v) => !hechas.some((h) => h.v === v)).map((v) => `${m.id} › ${v.nombre}`));
  const vistaPrevia = marca.d.modelos.map((m) => ({ id: m.id, versiones: m.versiones.map((v) => ({ nombre: v.nombre, specs: { equipo: hechas.find((h) => h.v === v)?.ordenado ?? v.specs?.equipo } })) }));
  cobertura(marca.d.marca, vistaPrevia);
  if (faltan.length) console.log(`  Versiones que este archivo no cubre (${faltan.length}): ${faltan.slice(0, 12).join('; ')}${faltan.length > 12 ? '…' : ''}`);
  if (modo === 'aplicar') {
    for (const h of hechas) h.v.specs.equipo = h.ordenado;
    const sangria = (marca.texto.match(/\n( +)"/) ?? [null, '  '])[1].length;
    writeFileSync(marca.ruta, JSON.stringify(marca.d, null, sangria) + (marca.texto.endsWith('\n') ? '\n' : ''), 'utf8');
    console.log(`  Aplicado a data/${captura.marca}.json (${hechas.length} versiones).`);
  }
}
process.exit(fallos ? 1 : 0);
