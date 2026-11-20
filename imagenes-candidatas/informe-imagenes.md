# Banco provisional de imágenes · Informe Parte A

**13 páginas de fotografías candidatas verificadas + 1 marcador geométrico creado localmente.** Fecha de consulta: 13-11-2026. No hay fotografías de stock descargadas dentro de esta entrega.

## Cobertura planificada

| Uso | Slugs principales | Páginas adicionales | Estado real |
|---|---|---|---|
| Portadas | `categoria-conservacion`, `categoria-cocina`, `categoria-loncheras`, `categoria-botellas`, `categoria-servir` | 4 portadas alternativas | 9 páginas verificadas; 0 fotografías recibidas |
| Banners | `banner-dia-madre`, `banner-regreso-clases`, `banner-navidad`, `banner-general` | ninguna | 4 páginas verificadas; 0 fotografías recibidas |
| Marcador | `placeholder-producto` | ninguna | icono propio creado localmente (no es producto comercial) |

**Licencia visible** en cada página: `Free` / `Free to use` de Pexels. La licencia general consultada: https://www.pexels.com/license/. Pexels permite uso y modificación para sitios y banners, pero prohíbe insinuar aprobación de personas o marcas. El propietario debe revisar cada página y los detalles de la imagen al descargarla: no se han verificado pixel a pixel logos/rostros ni licencias futuras.

Las fotos son **solo ambientales y marcadores temporales**, no constituyen fotografías de artículos Tupperware. No se confunden con la identidad ni con las imágenes comerciales de Montigo, Tecnoimpo o Home Phase.

## Nomenclatura y tratamiento

El listado recoge autor, URL individual, licencia textual, fecha, recorte, texto alternativo y estado. `fuentes.csv` se genera desde ese listado y registra por separado miniatura y archivo principal cuando existen. La variante `-1` se asigna al original `<slug>.jpg` y `-2` a `<slug>-2.jpg`, etc. Las fotos originales se conservan.

## Pendientes

1. Propietario: proporcionar catálogo real, nombres de productos, fotografías propias (preferentes), y validar cada licencia en la página de descarga.
2. Propietario: descargar 9 fotos para portadas/banners, y decidir si necesita las cuatro alternativas.
3. Ejecutar el procesador con esas fotos y revisar visualmente el recorte, marcas/logotipos y texto alternativo.
4. **Bloqueado**: Parte B (Sharp, subida y persistencia Docker) hasta validar Etapa 1. En esta entrega no se ha integrado nada al sistema.

## Procesamiento actualizado (revisión 13-11-2026)

- Entradas ICC (Display P3 y otros perfiles válidos): píxeles convertidos a **sRGB** con ImageCms, antes del WebP; alfa respetado.
- Portadas y marcador: 1:1, hasta 1200 × 1200 px, 200 KiB. Banners: 16:9, hasta **1920 × 1080 px, 250 KiB**. Miniaturas: 400 px de lado mayor y 40 KiB.
- Original inválido: se salta solo ese original, se sigue con los demás, se escribe `fallido` en `fuentes.csv` y se indica el motivo al final; el comando devuelve código 1. `--estricto` conserva el comportamiento de todo o nada (código 2).
- No hay todavía fotografías ajenas descargadas; no se afirma revisión de sus perfiles, contenido ni recortes. La Parte B sigue bloqueada.
