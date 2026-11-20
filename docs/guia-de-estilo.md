# Guía de estilo — TupperWare Yacuiba v2

## Identidad conservada

- Coral de marca: `#E8501A`, para acentos e ilustraciones; variante de texto/accesibilidad: `#A43A12`.
- Azul marino: `#1A2E4A`; crema: `#FDFAF6`. Blanco para tarjetas.
- Encabezados: Playfair Display con Georgia como respaldo. UI: Inter con fuente del sistema como respaldo.
- Se conservan las clases y los identificadores utilizados por los scripts originales; la capa `responsive-v2.css` aporta overrides identificables.

## Componentes

- Botones, pills y objetivos táctiles: mínimo 44 × 44 CSS px (el stylesheet reserva 46px para evitar redondeo subpíxel).
- Inputs de texto, fecha, selección y textarea: mínimo 16 CSS px.
- Foco visible: contorno sólido con contraste sobre el fondo.
- Menú administrativo: pills horizontales con **scroll interno** en móvil, no sidebar oscuro; mismo orden en las siete páginas.
- Tablas anchas: desplazar dentro de su contenedor, sin desbordamiento de página.
- Imágenes: `max-width:100%`, hero móvil con `object-fit: contain` para no perder elementos del banner 16:9.
- Respeto a `prefers-reduced-motion`.

## Viewports de referencia

360, 390, 768, 1024 y 1440 px. Los controles se verifican con Chromium y datos simulados. Se requiere confirmación con Docker real y teléfono físico.

## CSS inline de administración — inventario

Los seis HTML originales del administrador contienen estilos `<style>` propios de página, además de `admin.css`. Se **mantuvieron** para preservar selectores; `responsive-v2.css` solo añade reglas de adaptación y contraste, sin copiar esos bloques. `predicciones.html` usa su nuevo `predicciones.css` sin estilo inline.

## Accesibilidad pendiente

El contraste de texto se midió mediante colores calculados de CSS y fórmula WCAG 2.1. Hay casos que todavía no cumplen AA y otros no evaluables automáticamente por imágenes, gradientes o transparencias. Consultar `docs/reportes/auditoria-contraste.json`. No considerar AA aprobado hasta remediar y repetir pruebas manuales y automatizadas.


## Accesibilidad y tipografías locales (14/11/2026)

Coral original de marca `#E8501A` para identidad, pero para texto pequeño sobre claro usar `--coral-text:#983210` o `--coral-aa:#A13910`, cumpliendo 4,5:1 sobre crema. En superficies oscuras usar `--text-on-navy:#F4F7FC` y coral claro `--text-coral-on-navy:#FFD2B9`. Textos encima de fotografía: colocar superficie azul marino opaca al 93–94 % debajo, no depender solo del sombreado. Los botones principales usan coral oscurecido y letras blancas.

La familia Inter y Playfair Display se entrega como 16 archivos WOFF2 (latin y latin-ext; pesos 400, 500, 600, 700) **descargados en el build Docker** desde paquetes npm fijados `5.2.8`; no se almacenan archivos de fuentes en el repositorio. Las pruebas de contraste se hicieron con fuentes de respaldo locales y deben repetirse con WOFF2 instaladas. Ver `frontend/css/local-fonts.css` y `docs/reportes/auditoria-contraste.json` para las 82 muestras no medidas.
