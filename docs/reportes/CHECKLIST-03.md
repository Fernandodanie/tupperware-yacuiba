# CHECKLIST-03 · Revisión de mejoras de la Parte A — 13/11/2026

**Leyenda:** [x] ejecutado/verificado; [ ] pendiente; [—] fuera de alcance.

## Perfiles ICC

- [x] Conversión con `ImageCms.profileToProfile` hacia sRGB **antes** de WebP; prueba P3 valida cambio real de píxeles (pytest).
- [x] Perfil ICC inválido o incompatible devuelve error explícito (pytest).
- [x] Se conserva alfa sobre fondo crema después de convertir color; ICC + alfa probado (pytest).
- [x] ICC junto con orientación EXIF probado (pytest).
- [x] CMYK sin perfil y originales intactos probados (pytest).

## Banners y formatos

- [x] Banner 16:9 **hasta 1920 × 1080 px, ≤ 250 KiB** (pytest).
- [x] Miniatura de banner 400 × 225 px y ≤ 40 KiB (pytest).
- [x] Portadas/marcador conservan hasta 1200 × 1200 px y 200 KiB; miniatura 400 px, 40 KiB (pytest).
- [x] Sin ampliación de originales pequeños; recorte centrado sin deformación (pytest).
- [x] README y diccionario `diccionario-imagenes.md` actualizados con diferencias de tamaños y comportamiento ICC.

## Tolerancia y regresiones

- [x] Modo predeterminado procesa originales válidos aunque otros sean inválidos (pytest).
- [x] Se registra una fila `fallido` por cada inválido con motivo; se informa lista al final (pytest).
- [x] Salida CLI 1 cuando hay errores parciales; salida 0 sin inválidos; `--estricto` aborta sin nuevas salidas (código 2) (pytest + ejecución local).
- [x] Faltantes que nunca fueron descargados se identifican como `pendiente_descarga` (pytest + ejecución local).
- [x] Entradas maliciosas, formatos inválidos, variantes duplicadas, límites y nombres conservan protección (pytest).
- [x] 28 pruebas con Python 3.13.5, Pillow 12.3.0 y pytest 9.0.2 en venv nuevo con dependencias instaladas localmente.
- [ ] Instalación de dependencias desde PyPI en el venv (DNS inaccesible; ruedas reconstruidas de paquetes preinstalados).
- [ ] Procesamiento de fotos propias o descargadas por el propietario (no entregadas todavía).
- [x] ZIP extraído en carpeta independiente: 28/28 pruebas, ejecución del marcador y SHA-256 **3/3 idénticos**.

## Propiedad, seguridad y dependencias

- [x] ZIP revisado: 17 archivos, sin fotos de terceros, respaldo QA, secretos, bases, código backend/frontend, cachés ni dependencias.
- [ ] Aprobación visual y de licencia de cada foto por el propietario.
- [—] Parte B sigue bloqueada hasta validación Docker Etapa 1 y autorización expresa del propietario.
- [—] No se ejecutaron Docker, Sharp, PostgreSQL ni pruebas de persistencia.

**Estado:** herramientas de la Parte A mejoradas; revisión del propietario pendiente.
