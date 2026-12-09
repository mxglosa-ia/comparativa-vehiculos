# Formato de datos del catálogo

Un archivo JSON por marca en `data/<marca>.json` (UTF-8, sin BOM). Solo información publicada en la página oficial de la marca en México. Lo que la página no publica va como `null`; nunca se estima ni se completa con otras fuentes.

```json
{
  "marca": "Toyota",
  "sitio": "https://www.toyota.mx",
  "capturado": "2026-12-08",
  "categorias": ["Autos", "SUVs", "Pickups"],
  "modelos": [
    {
      "id": "toyota-corolla-2026",
      "nombre": "Corolla",
      "anio": 2026,
      "categoria": "Autos",
      "url_fuente": "https://www.toyota.mx/...",
      "url_ficha": "https://.../ficha-tecnica.pdf",
      "imagen": "https://.../corolla.png",
      "garantia": "3 años o 60,000 km",
      "versiones": [
        {
          "nombre": "LE CVT",
          "precio": 439900,
          "precio_nota": null,
          "specs": {
            "tipo_motorizacion": "Gasolina",
            "motor": "2.0 L, 4 cilindros",
            "cilindrada_l": 2.0,
            "potencia_hp": 168,
            "torque_lbpie": 151,
            "transmision": "CVT",
            "traccion": "Delantera",
            "rendimiento_ciudad_kml": null,
            "rendimiento_carretera_kml": null,
            "rendimiento_combinado_kml": 18.9,
            "bateria_kwh": null,
            "autonomia_km": null,
            "autonomia_total_km": null,
            "carga_rapida": null,
            "aceleracion_0_100_s": null,
            "largo_mm": 4630,
            "ancho_mm": 1780,
            "alto_mm": 1435,
            "distancia_ejes_mm": 2700,
            "altura_piso_mm": null,
            "peso_kg": 1345,
            "cajuela_l": 371,
            "tanque_l": 50,
            "pasajeros": 5,
            "capacidad_carga_kg": null,
            "capacidad_arrastre_kg": null,
            "rines": "Aluminio 16\"",
            "frenos": "Disco ventilado / disco sólido",
            "suspension_delantera": "McPherson",
            "suspension_trasera": "Multilink",
            "bolsas_aire": 7,
            "seguridad": ["Toyota Safety Sense", "Control de estabilidad"],
            "equipamiento": ["Pantalla 8\"", "Apple CarPlay y Android Auto"]
          },
          "notas": null
        }
      ]
    }
  ]
}
```

Una marca puede repartirse en varios archivos cuando tiene más de un sitio oficial (por ejemplo `volkswagen.json` y `volkswagen-comerciales.json`): llevan el mismo `marca` y el generador los une; mandan `sitio` y `capturado` del archivo de nombre más corto.

## Reglas

- `categoria`: el nombre exacto con el que la página oficial agrupa el modelo (por ejemplo «SUVs», «Híbridos», «Pickups»). `categorias` lista esos nombres en el orden del sitio. Si un modelo aparece en dos grupos, se usa el de carrocería y el otro se anota en `notas` de la primera versión.
- `anio`: año modelo, solo 2026 o 2027. Si un mismo modelo se vende en ambos años, son dos entradas.
- `tipo_motorizacion`: uno de `Gasolina`, `Diésel`, `Híbrido`, `Híbrido enchufable`, `Eléctrico`.
- `traccion`: uno de `Delantera`, `Trasera`, `4x4`, `AWD`.
- `precio`: pesos mexicanos, número entero, precio de lista publicado. Si es promoción, el de lista va en `precio` y la promoción en `precio_nota`.
- Unidades: potencia en hp, torque en lb-pie, medidas en mm, peso en kg, volúmenes en litros, rendimiento en km/l, batería en kWh, autonomía en km. Si la marca publica en otra unidad se convierte (1 kW = 1.341 hp; 1 Nm = 0.7376 lb-pie; 1 cv = 0.986 hp) y se redondea; el valor original se anota en `notas`.
- Autonomía: `autonomia_km` es la eléctrica (en eléctricos, la total). En híbridos enchufables, la autonomía combinada de gasolina más batería va en `autonomia_total_km`. Anotar el ciclo (NEDC, WLTP, CLTC, EPA) en `notas`.
- `seguridad` y `equipamiento`: de 4 a 10 frases cortas por versión, lo más relevante para comparar.

## Fuente de cada dato

Por omisión, un dato viene de la ficha técnica o de la página del modelo (`url_ficha`, `url_fuente`). Cuando un dato se toma de otro documento, la versión lo declara en `fuentes`, con una entrada por campo:

```json
"specs": { "peso_kg": 1345, "rendimiento_combinado_kml": 17.2 },
"fuentes": {
  "peso_kg": { "tipo": "manual", "detalle": "Manual del propietario Corolla 2027, sección Especificaciones", "url": "https://www.toyota.mx/..." },
  "rendimiento_combinado_kml": { "tipo": "gobierno", "detalle": "Portal de gobierno, registro Corolla 2027 2.0 L CVT", "url": "https://...gob.mx/..." }
}
```

Valores de `tipo`:

- `manual`: manual del propietario publicado en el sitio oficial de la marca.
- `catalogo`: catálogo, folleto o guía de producto publicado en el sitio oficial de la marca.
- `sitio`: otra página del sitio oficial (configurador, cotizador, preguntas frecuentes, página de garantía).
- `gobierno`: portal oficial del gobierno de México (dominio `.gob.mx`). Solo se usa para rendimiento de combustible.

El campo puede ser cualquier clave de `specs`, `garantia` o `equipo` (cuando el equipamiento comparable sale de otro documento).

Reglas de la pasada de huecos:

- Solo se llenan campos vacíos. Un valor ya cargado no se sustituye; si el nuevo documento lo contradice, se anota la diferencia en `notas` y se reporta.
- El documento debe corresponder al mismo modelo y año modelo, o decir expresamente que lo cubre. Un manual de otro año o de otro mercado no sirve.
- Se edita el JSON existente (cargar, modificar, guardar). No se regenera desde cero ni con guiones anteriores, porque el archivo tiene correcciones posteriores.

## Rendimiento según el gobierno

El rendimiento del catálogo oficial de la CONUEE no se mezcla con el que publica cada marca: es una prueba de laboratorio no ajustada al uso real (algunas marcas publican esa misma cifra y otras una ajustada, más baja). La copia completa del catálogo (`data/_gobierno.json`) es solo de trabajo y no se sube al repositorio; el sitio publica únicamente las cifras citadas en el cruce, que lleva su propia `fuente` (nombre, url, fecha de consulta). Se muestra en renglones propios para poder comparar todas las marcas con el mismo método.

`data/_gobierno_cruce.json` dice qué registro del catálogo corresponde a cada versión:

```json
{ "cruces": [
  { "id": "honda-civic-2027", "version": "i-Style", "anio": 2027, "registro": "CIVIC I-STYLE",
    "ciudad": 15.1, "carretera": 21.3, "combinado": 17.4,
    "url": "https://www.gob.mx/cms/uploads/...pdf#page=27",
    "confianza": "alta", "criterio": "Mismo año, misma versión, motor 2.0 L y CVT" }
] }
```

El generador solo aplica los cruces con `confianza: "alta"` y cuyo `anio` coincide con el año modelo. Un registro de 2026 no se usa para un modelo 2027.

## Llamados a revisión (Profeco)

Segunda excepción de gobierno, autorizada el 2026-12-09. `data/_llamados.json` guarda las alertas automotrices de la Red de Alerta Rápida de Profeco (alertas.gob.mx) y el enlace al buscador por NIV del sitio oficial de cada marca:

```json
{ "fuente": { "nombre": "Red de Alerta Rápida de Profeco", "url": "https://alertas.gob.mx/archivo", "capturado": "2026-12-09" },
  "buscadores": { "Kia": { "url": "https://www.kia.com/mx/owners/warranty-recalls/recalls.html" } },
  "alertas": [
    { "numero": "023/2026", "empresa": "Kia México", "fecha": "2026-09-15", "publicada": "2026-10-15",
      "afecta": "K3 Hatchback 2024 a 2027 y K4 Hatchback 2026 y 2027",
      "falla": "…", "remedio": "…", "url": "https://alertas.gob.mx/alerta/15",
      "modelos": ["kia-k3-hatchback-2027", "kia-k4-hatchback-2027"] }
  ] }
```

- Una alerta solo se liga a un modelo cuando su página de detalle nombra ese modelo y su rango de años incluye el año modelo del catálogo. Las fechas de vigencia de la campaña no cuentan como año modelo.
- `falla` y `remedio` se redactan con palabras propias y cortas; el texto completo queda en el enlace.
- Las quejas de Profeco (Datos Abiertos, Buró Comercial) no se integran: no traen marca ni modelo del auto y casi todas son contra agencias o financieras.
- El archivo histórico de 2025 de alertas.gob.mx muestra marca, modelo y descripción de alertas distintas en un mismo renglón; no se usa sin confirmar cada alerta en otra página de Profeco.
- La lista más completa es la de gob.mx, «Alerta Rápida Profeco 2026» (https://www.gob.mx/profeco/documentos/alerta-rapida-profeco-2026), con un PDF por alerta. `fecha` puede ir en `null` cuando el PDF no trae la fecha legible.

## Próxima actualización

`data/_actualizacion.json` guarda `ultima` (fecha de la revisión publicada) y `proxima` (fecha prometida para la siguiente), en formato AAAA-MM-DD. La página las muestra bajo el título del catálogo y al pie; si la fecha `proxima` ya pasó, el aviso dice que la actualización está pendiente. Al publicar cada actualización se cambian las dos fechas.

## Equipamiento comparable

`specs.equipo` guarda, por versión, el equipamiento de la lista fija de `data/_equipo.json` (los mismos renglones para todas las marcas, cada uno con su criterio):

```json
"equipo": { "frenado_autonomo": true, "crucero_adaptativo": false, "camara_reversa": true }
```

- `true`: la ficha técnica o la página oficial de esa versión y año modelo lo indica como equipo de serie.
- `false`: el documento oficial dice que esa versión no lo trae. Vale cuando la ficha lo marca con guion, «N/D» o «no disponible», o cuando la tabla por versión de la misma ficha lo lista solo para otras versiones del mismo modelo.
- Clave omitida: la marca no lo publica para ese modelo. No se deduce un «no» de que el documento simplemente no lo mencione, ni un «sí» de lo que suele traer el segmento.
- El equipo opcional o de paquete con costo no cuenta como `true`; se omite.

Se captura en un archivo aparte y se integra con `node tools/equipo.mjs aplicar <archivo.json>`, que valida claves, modelos y nombres de versión. `node tools/equipo.mjs cobertura` muestra cuánto hay capturado por marca. Los renglones de texto libre `seguridad` y `equipamiento` se conservan como «destacados».
