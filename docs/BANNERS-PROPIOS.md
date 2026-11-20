# Inventario y selección de banners aportados por el propietario

**Origen declarado:** `Banner Multimedia.zip`, enviado por el propietario. **Licencia registrada:** `material del negocio`. Este documento no prueba titularidad de marcas, personajes ni permiso de modelos; comprobar visualmente antes de publicar.

## Regla de selección (determinista)

1. Se inventariaron las **21 imágenes** con nombre, medidas, tamaño, fecha interna del ZIP y SHA-256 en `imagenes-candidatas/inventario-banner-propio.csv`.
2. Se prefirió la versión final **«Editado N»** frente a `banner N` y `16.9 N`, por ser una edición posterior según las marcas temporales del ZIP.
3. Se seleccionó `Editado 1.png` a `Editado 6.png`. Se descartó `Editado 7.jpg` por contener una referencia a una marca/personaje ajeno visible; las versiones previas de la serie 7 también quedaron excluidas.
4. No se incluyen imágenes QA del repositorio original. Las versiones preliminares se conservan únicamente en el ZIP del propietario, no en el entregable.
5. Se generaron seis WebP principales (máximo **1920 px de ancho y 250 KiB**) y seis miniaturas (máximo **400 px de ancho y 40 KiB**). Los originales son de ~1672 px: **no se amplían artificialmente** a 1920 px.
6. Las fotos son material publicitario propio, **no prueba de inventario real** ni foto de catálogo. El propietario debe revisar texto, derechos sobre diseños, objetos y cualquier mano parcial visible antes de activar el seed.

## Trazabilidad

- Originales seleccionados: `imagenes-candidatas/originales-propias/banner-propio-01.png` … `banner-propio-06.png` (copias de las ediciones; original `Banner Multimedia.zip` no se modifica).
- Tabla de uso, licencia, autor y texto alternativo: `imagenes-candidatas/lista-banners-propios.csv` y `imagenes-candidatas/fuentes.csv`, filtrando `origen=propia`.
- Procesador reutilizado: `python scripts/procesar_imagenes.py --lista imagenes-candidatas/lista-banners-propios.csv --originales imagenes-candidatas/originales-propias --salida imagenes-candidatas/procesadas --fuentes imagenes-candidatas/fuentes-propias.csv`.
- Para combinar fuentes del banco de imágenes y banners propios, ejecutar `python scripts/consolidar_fuentes.py`.
- Copias para el seed manual del backend: `backend/seed-images/banner/` y `banner/thumbs/`.

Las variantes descartadas no se publican. La revisión visual detectó manos parciales en algunas fotografías, **sin rostros, teléfonos ni direcciones evidentes** en las seis seleccionadas; esto no sustituye la revisión comercial final a resolución completa del propietario.
