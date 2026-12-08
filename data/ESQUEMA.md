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

## Reglas

- `categoria`: el nombre exacto con el que la página oficial agrupa el modelo (por ejemplo «SUVs», «Híbridos», «Pickups»). `categorias` lista esos nombres en el orden del sitio. Si un modelo aparece en dos grupos, se usa el de carrocería y el otro se anota en `notas` de la primera versión.
- `anio`: año modelo, solo 2026 o 2027. Si un mismo modelo se vende en ambos años, son dos entradas.
- `tipo_motorizacion`: uno de `Gasolina`, `Diésel`, `Híbrido`, `Híbrido enchufable`, `Eléctrico`.
- `traccion`: uno de `Delantera`, `Trasera`, `4x4`, `AWD`.
- `precio`: pesos mexicanos, número entero, precio de lista publicado. Si es promoción, el de lista va en `precio` y la promoción en `precio_nota`.
- Unidades: potencia en hp, torque en lb-pie, medidas en mm, peso en kg, volúmenes en litros, rendimiento en km/l, batería en kWh, autonomía en km. Si la marca publica en otra unidad se convierte (1 kW = 1.341 hp; 1 Nm = 0.7376 lb-pie; 1 cv = 0.986 hp) y se redondea; el valor original se anota en `notas`.
- Autonomía: `autonomia_km` es la eléctrica (en eléctricos, la total). En híbridos enchufables, la autonomía combinada de gasolina más batería va en `autonomia_total_km`. Anotar el ciclo (NEDC, WLTP, CLTC, EPA) en `notas`.
- `seguridad` y `equipamiento`: de 4 a 10 frases cortas por versión, lo más relevante para comparar.
