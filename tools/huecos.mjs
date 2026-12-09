// Lista los datos vacíos de una marca, versión por versión.
// Uso: node tools/huecos.mjs toyota
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const marca = process.argv[2];
if (!marca) { console.error('Uso: node tools/huecos.mjs <marca>   (toyota, honda, byd, chevrolet, nissan, geely, chery, kia, mazda, volkswagen, mg)'); process.exit(1); }
const raiz = join(dirname(fileURLToPath(import.meta.url)), '..');
const d = JSON.parse(readFileSync(join(raiz, 'data', `${marca}.json`), 'utf8'));

// Campos que no aplican según la motorización: no cuentan como hueco.
const noAplica = (campo, s) => {
  const m = s.tipo_motorizacion;
  if (campo === 'autonomia_total_km') return m !== 'Híbrido enchufable';
  if (['bateria_kwh', 'autonomia_km', 'carga_rapida'].includes(campo)) return m !== 'Eléctrico' && m !== 'Híbrido enchufable';
  if (['cilindrada_l', 'tanque_l', 'rendimiento_ciudad_kml', 'rendimiento_carretera_kml', 'rendimiento_combinado_kml'].includes(campo)) return m === 'Eléctrico';
  return false;
};
const CAMPOS = ['tipo_motorizacion', 'motor', 'cilindrada_l', 'potencia_hp', 'torque_lbpie', 'transmision', 'traccion',
  'rendimiento_ciudad_kml', 'rendimiento_carretera_kml', 'rendimiento_combinado_kml', 'bateria_kwh', 'autonomia_km', 'autonomia_total_km',
  'carga_rapida', 'aceleracion_0_100_s', 'largo_mm', 'ancho_mm', 'alto_mm', 'distancia_ejes_mm', 'altura_piso_mm', 'peso_kg',
  'cajuela_l', 'tanque_l', 'pasajeros', 'capacidad_carga_kg', 'capacidad_arrastre_kg', 'rines', 'frenos',
  'suspension_delantera', 'suspension_trasera', 'bolsas_aire', 'seguridad', 'equipamiento'];

let total = 0;
for (const m of d.modelos) {
  console.log(`\n${m.id}  (${m.categoria})${m.url_ficha ? '' : '  [sin url_ficha]'}${m.imagen ? '' : '  [sin imagen]'}${m.garantia ? '' : '  [sin garantía]'}`);
  for (const v of m.versiones) {
    const s = v.specs ?? {};
    const faltan = CAMPOS.filter((k) => (s[k] == null || (Array.isArray(s[k]) && !s[k].length)) && !noAplica(k, s));
    total += faltan.length;
    console.log(`  ${v.nombre}${v.precio == null ? '  [sin precio]' : ''}: ${faltan.length ? faltan.join(', ') : 'completo'}`);
  }
}
console.log(`\nTotal de datos vacíos: ${total}`);
