# Diccionario de imágenes · Tupperware Yacuiba v2 · Parte A

Todos los elementos externos son imágenes **ambientales provisionales** y no fotografías de artículos comerciales Tupperware. El propietario debe verificar contenido y licencias antes de utilizarlas.

## Formatos de imagen (máximos, no objetivos de ampliación)

| Uso (`uso`) | Subcarpeta | Proporción | Principal | Límite principal | Miniatura | Límite miniatura |
|---|---|---|---|---|---|---|
| `portada` | `categorias` | 1:1 | 1200 × 1200 px | 200 KiB | 400 × 400 px | 40 KiB |
| `banner` | `banners` | 16:9 | **1920 × 1080 px** | **250 KiB** | 400 × 225 px | 40 KiB |
| `marcador` | `marcadores` | 1:1 | 1200 × 1200 px | 200 KiB | 400 × 400 px | 40 KiB |

No se amplían originales pequeños. La compresión empieza en calidad WebP 80; si es necesario, disminuye calidad y resolución para cumplir el peso. Toda entrada con ICC presente se convierte a sRGB con ImageCms/LittleCMS (el ICC inválido es error); RGB sin ICC se trata como sRGB. La transparencia se compone sobre crema `#FDFAF6`. No se alteran originales.

## `lista-de-descargas.csv`

| Columna | Significado |
|---|---|
| `slug` | Identificador único que da nombre a los originales descargados, sin tildes/espacios |
| `uso` | `portada`, `banner` o `marcador` |
| `fuente` | Procedencia de la página / generación local |
| `url_pagina_foto` | Página individual de fotografía, no enlace inventado a archivo |
| `autor_visible` | Autor mostrado en la página al revisar |
| `licencia_indicada_pagina` | Texto de licencia visto, sujeto a revisión al descargar |
| `fecha_consulta` | Fecha en que se consultó la página |
| `recorte_recomendado` | `1:1` o `16:9`, coherente con `uso` |
| `alt_text` | Texto alternativo en español |
| `estado_verificacion` | Estado de la verificación documental de la página |

## `fuentes.csv` (resultado del procesador)

| Columna | Descripción |
|---|---|
| `archivo` | Ruta relativa bajo `procesadas/` del WebP producido; vacío en pendientes/fallos |
| `slug` | Identificador de imagen que enlaza a `lista-de-descargas.csv` |
| `uso` | `portada`, `banner` o `marcador` |
| `producto_slug` | Vacío: no hay catálogo real y no se asignan imágenes genéricas a artículos |
| `origen` | `stock_libre` para Pexels o `creacion_local` para el marcador |
| `url_origen` | Página de procedencia tomada del listado |
| `licencia` | Licencia registrada en el listado, no aprobación adicional |
| `autor` | Nombre del autor indicado en el listado |
| `fecha_consulta` | Fecha de consulta registrada |
| `fecha_descarga` | Vacía hasta que el propietario verifique la descarga real |
| `alt_text` | Descripción accesible en español |
| `estado_procesamiento` | `pendiente_descarga`, `procesado_pendiente_aprobacion`, `generado` o **`fallido`** |
| `notas` | Motivo del fallo o indicación de principal/miniatura y revisión pendiente |

**Códigos de salida:** `0`: sin originales inválidos (puede haber pendientes); `1`: éxito parcial, imágenes válidas generadas y errores listados al final; `2`: error global o `--estricto` fallido, sin publicar nuevas imágenes por fallos de validación. Los reemplazos de archivo son atómicos individualmente, no transacciones multiarcivo frente a fallos de disco.
