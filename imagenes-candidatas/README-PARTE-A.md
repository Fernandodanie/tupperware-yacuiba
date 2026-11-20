# Tupperware Yacuiba — Etapa 3, Parte A (imágenes provisionales)

> **NO SON FOTOS DEL CATÁLOGO REAL.** Las 13 páginas verificadas son fotografías ambientales candidatas para portadas y banners; no representan productos Tupperware. La única imagen original incluida es el **marcador geométrico local** de fichas de producto. No se leyó ni reutilizó el respaldo QA ni sus 136 imágenes.

## Requisitos

Python **3.12 o superior**; pruebas ejecutadas con Python 3.13.5, Pillow 12.3.0 y pytest 9.0.2. La conversión de perfiles ICC usa `PIL.ImageCms`/LittleCMS, incluido en Pillow cuando está compilado con ese soporte.

```bash
python -m venv .venv
# Windows PowerShell: .venv\Scripts\Activate.ps1
# Linux/macOS: source .venv/bin/activate
python -m pip install -r requirements-imagenes.txt
```

Si falta acceso a PyPI, no consideres verificada la instalación: instala los paquetes desde una fuente confiable accesible antes de procesar imágenes reales.

## 1. Descargar manualmente

1. Abre `imagenes-candidatas/lista-de-descargas.csv` con Excel o un editor de CSV.
2. Revisa **cada página de foto** y verifica nuevamente autor, licencia vigente, posibles logotipos, marcas visibles y personas identificables. Consulta https://www.pexels.com/license/ y no sugieras que las imágenes avalan al negocio.
3. Guarda la foto **original descargada de la propia página** en `imagenes-candidatas/originales/`, usando exactamente el `slug` de la fila: por ejemplo `categoria-botellas.jpg` o `banner-navidad.png`. Para más de una foto del mismo slug puedes usar `categoria-botellas-2.jpg` (genera `-2.webp`).
4. Si la imagen no es apropiada para recortar sin cortar objetos importantes, **no la uses**: busca otra o toma una foto propia. Las páginas no son fotografías descargadas, ni su URL constituye garantía de uso.
5. No descargues ni reutilices las imágenes de `tupperware-yacuiba.zip` marcadas como test, ni fotografías comerciales de otros negocios.

Hay 5 portadas principales, 4 banners, 4 portadas alternativas opcionales y 1 marcador local, para **14 recursos previstos**. **Solo 9** fotos son necesarias para cubrir las 5 categorías y 4 campañas: las otras 4 son alternativas. El marcador no necesita descarga.

## 2. Procesar archivos descargados

Desde esta carpeta:

```bash
python scripts/procesar_imagenes.py --generar-marcador
```

Sin archivos descargados, el comando genera **solo el marcador** y un `fuentes.csv` que identifica explícitamente los **13 originales pendientes**; nunca inventa imágenes. Si el propietario ya descargó los originales, también se generan imágenes en:

```
imagenes-candidatas/procesadas/
  categorias/<slug>-1.webp
  categorias/thumbs/<slug>-1.webp
  banners/<slug>-1.webp
  banners/thumbs/<slug>-1.webp
  marcadores/placeholder-producto-1.webp
  marcadores/thumbs/placeholder-producto-1.webp
```

Opciones de CLI:

```bash
python scripts/procesar_imagenes.py --help
python scripts/procesar_imagenes.py --lista archivo.csv --originales carpeta --salida destino --fuentes fuentes.csv
python scripts/procesar_imagenes.py --estricto  # exige todas las fotos y deshace el lote ante fallos de validación
```

**Formato:** WebP, calidad inicial ≈80. Tamaños **máximos** (nunca se amplía una foto pequeña):

| Uso | Principal | Peso principal | Miniatura | Peso miniatura | Recorte |
|---|---|---|---|---|---|
| Portada de categoría | 1200 × 1200 px | ≤ 200 KiB | 400 × 400 px | ≤ 40 KiB | 1:1 centrado |
| Banner ambiental | **1920 × 1080 px** | **≤ 250 KiB** | 400 × 225 px | ≤ 40 KiB | 16:9 centrado |
| Marcador de producto | 1200 × 1200 px | ≤ 200 KiB | 400 × 400 px | ≤ 40 KiB | 1:1 centrado |

Las dimensiones son el **máximo deseado** para originales suficientemente grandes y compresibles. Si una foto es más pequeña se conserva su tamaño; si su complejidad impide cumplir el peso máximo, se reduce primero la calidad y después la resolución, manteniendo la proporción. No hay deformación. La dimensión resultante está siempre sujeta al límite en bytes. Los recortes son centrados. La salida de banners se dimensiona a proporción 16:9 exacta para entradas suficientemente grandes. Informa si un recorte descarta más del 40 % y **rechaza** si descarta más del 75 %. Revisa manualmente los recortes: el software no identifica qué elementos son importantes para el fotógrafo.

Entradas JPEG, PNG y WebP (tipo real verificado); no GIF, animados, archivos >25 MiB o >40 MP. Las imágenes con **perfil ICC incrustado** (por ejemplo, Display P3 de iPhone) se convierten al espacio **sRGB usando ImageCms/LittleCMS antes de producir WebP**: no se limita a quitar la etiqueta ICC. Un perfil ilegible o incompatible se declara fallido, nunca se ignora silenciosamente. Sin perfil ICC se asume el manejo convencional de sRGB; en CMYK se realiza la conversión de Pillow cuando no hay perfil. El canal alfa se compone sobre crema de la identidad visual. Los originales no se modifican.

**Comportamiento ante errores (nuevo):** por defecto, si hay originales inválidos, el script **continúa con los válidos**, registra cada fallo con su motivo en `fuentes.csv` (`estado_procesamiento=fallido`), imprime un listado `FALLIDOS` al final y **termina con código 1**. Las fotos aún no descargadas quedan como `pendiente_descarga` y no se consideran fallos en modo normal. Para el modo **todo o nada**, usa `--estricto`: cualquier original inválido o faltante aborta la ejecución antes de publicar nuevas imágenes o `fuentes.csv`, con código 2. Un error global de CSV o de escritura también finaliza con código 2. Las salidas se escriben mediante archivo temporal y reemplazo atómico por archivo; esta operación **no** constituye una transacción de todo el directorio si falla el disco durante la publicación. Si el contenido ya existe, no se reemplaza (idempotencia). No se eliminan archivos antiguos que queden huérfanos.

`fuentes.csv` distingue los estados `pendiente_descarga`, `procesado_pendiente_aprobacion` y `generado`; **no** marca una foto como aprobada automáticamente. El campo `fecha_descarga` queda vacío porque no se puede inferir honestamente de la foto original; el propietario puede actualizarlo cuando conserve un comprobante de descarga.

## 3. Pruebas automáticas sin conexión

```bash
python -m pytest -q tests/test_procesar_imagenes.py
```

Los tests crean imágenes JPEG y PNG en carpetas temporales: no necesitan internet ni fotos personales. Incluyen un **perfil ICC P3 de prueba generado localmente con LittleCMS** (`tests/fixtures/p3-prueba-generado.icc`) y comprueban la **transformación real de píxeles P3→sRGB**, incluso con transparencia, los banners 1920 × 1080 con límites de 250 KiB, dimensiones pequeñas sin ampliación, procesamiento parcial, varios fallos con orden y motivo, código de salida 1, `--estricto` con código 2 y ausencia de cambios parciales, además de las regresiones previas.

Para ver los códigos de salida de un lote real, ejecuta el comando normalmente y consulta `$LASTEXITCODE` (PowerShell) o `echo $?` (bash). Si devuelve 1, revisa el bloque `FALLIDOS` y las filas `fallido` de `fuentes.csv`, corrige los originales y repite: los válidos ya procesados no se reescriben si el contenido es idéntico.

## Limitaciones y siguiente etapa

**Parte B no iniciada:** el backend con Sharp, Multer, volumen persistente de Docker, CRUD de imágenes, limpieza de huérfanos y la carga al sistema quedan pendientes hasta que la **Etapa 1 esté validada con Docker** y el propietario autorice la integración. Ninguna imagen del ZIP se instaló en el catálogo real. Fotos reales y lista de productos aún no suministradas.

## 4. Diccionario de salida

Consulta `imagenes-candidatas/diccionario-imagenes.md` para ver las columnas de `fuentes.csv`, los estados de éxito/fallo y las dimensiones y límites de cada uso.
