# REPORTE FINAL — endurecimiento e integración TupperWare Yacuiba v2

**14/11/2026 · Estado: implementación entregada, producción no certificada.** Fuente de trabajo: ZIP `tupperware-yacuiba-v2-integrada-final-lock-corregido.zip` aportado por el propietario. Los cambios posteriores se hicieron exclusivamente sobre una copia extraída. No se modificaron bases ni datos reales.

## 1. Resumen (5 líneas)

- Contraste WCAG AA: 0 fallos entre 640 textos medidos sobre fondos rasterizados por Chromium en 17 páginas × 2 anchos; 82 textos permanecen fuera del área medible (archivo JSON con texto/selector/razón), sin declararlos aprobados.
- Fontsource Inter/Playfair Display 5.2.8 en stage de build Docker, 16 WOFF2 latin/latin-ext copiados al webroot; eliminado todo Google Fonts de HTML/CSS.
- CORS del mismo origen por defecto, X-Powered-By desactivado, limitadores para registro y subida, CSP Report-Only, healthchecks frontend/ML, preservación de Host y protocolo desde Caddy.
- Importador de catálogo real por CSV (simulación, idempotencia por nombre/categoría, fotos procesadas por Sharp, categorías faltantes) y plantilla de cinco filas ficticias **no importadas**.
- Perfil de producción Compose+Caddy HTTPS, documentación de VPS, backups, restauración, seguridad y actualizaciones sin destruir volúmenes.

## 2. Archivos creados o modificados

**Nuevos**: `frontend/css/local-fonts.css`; `frontend/package.json` actualizado; `backend/src/middlewares/cors-origin.js`, `backend/src/middlewares/limites-publicos.js`; `backend/scripts/importar-catalogo.js`, `backend/scripts/importar-catalogo-lib.js`, `scripts/importar-catalogo.sh`, `scripts/importar-catalogo.ps1`, `docs/plantilla-catalogo.csv`; `docker-compose.prod.yml`, `Caddyfile`, `docs/DESPLIEGUE.md`; `tests/test_endurecimiento.py`, `backend/tests/importar-catalogo.node.test.js`, `backend/tests/cors-origin.node.test.js`, `backend/tests/limites-publicos.node.test.js`; este reporte y checklist.

**Modificados**: `frontend/Dockerfile`, `frontend/nginx.conf`, `frontend/security-headers.conf`, `frontend/css/main.css`, `frontend/css/responsive-v2.css`, los 17 HTML (solo referencias de fuentes y unas clases de página), `backend/src/app.js`, `backend/src/config/env.js`, `backend/src/config/multer.js`, `backend/src/modules/auth/auth.routes.js`, `docker-compose.yml`, `.env.example`, `scripts/backup-db.sh`, `scripts/backup-db.ps1`, `scripts/restore-db.sh`, `tests/browser/auditar_contraste.py`, README y documentos de versión, pendientes y estilo. No se modificaron los JS del frontend ni los contratos de ML. `backend/package-lock.json` se conserva del ZIP corregido recibido.

## 3. Pruebas REALMENTE ejecutadas

| Comando ejecutado (en raíz salvo indicación) | Resultado observado |
|---|---|
| `python tests/browser/auditar_contraste.py` | **640 evaluados, 0 fallos, 82 fuera de área rasterizada**, 34 vistas (17 páginas a 390 y 1440), gradientes e imagen propia del hero; detalles en `docs/reportes/auditoria-contraste.json` |
| `python tests/browser/auditar_responsive.py` | **85 vistas**, 0 desbordes, 0 inputs menores de 16 px, 0 objetivos táctiles pequeños, 0 errores de consola detectados; archivo JSON generado |
| `python -m pytest -q tests/test_endurecimiento.py tests/test_nginx_integracion.py tests/browser/test_selectores.py` | **12 pruebas + 15 subpruebas, todas aprobadas**; Nginx real contra backend simulado (cabeceras, estáticos, `/api`, `/uploads`) |
| `node --test backend/tests/importar-catalogo.node.test.js backend/tests/cors-origin.node.test.js backend/tests/limites-publicos.node.test.js` | **10/10 aprobadas**: CSV, simulación sin base, fotos inseguras, idempotencia doble, bloqueo de IP y CORS |
| `node backend/scripts/importar-catalogo.js docs/plantilla-catalogo.csv --simular` | **5 filas válidas, 0 escrituras**; la plantilla es artificial y nunca se importó |
| `cd ml-service && PYTHONPATH=. python -m pytest -q tests` | **6/6 aprobadas**, mismas pruebas existentes del servicio de predicción |
| `node --check` para módulos nuevos/modificados | Sintaxis JavaScript aprobada |
| `python -m pytest -q data/tests tests/test_procesar_imagenes.py tests/test_migracion_sqlite.py` | **No aprobado**: el proceso agotó el tiempo de ejecución tras mostrar 37 puntos; sin resumen de pytest, no se declara pasada completa |
| `NODE_PATH=<dependencias antiguas> node --test backend/tests/*.node.test.js` | **No aprobado**: 15 pruebas pasaron y 4 suites fallaron al importar `sharp` (ausente en esa instalación antigua). No se usó la instalación de producción |
| `cd backend && npm ci --offline --no-audit --no-fund --ignore-scripts` | **Falló**: paquete `zip-stream@4.1.1` ausente de la caché; el lock corregido sí incluye `is-arrayish` |
| `cd frontend && npm install --offline --no-audit --no-fund --ignore-scripts --no-package-lock` | **Falló**: `@fontsource/inter` no estaba en caché |

Las pruebas rasterizadas ocultan glifos manteniendo los fondos visuales y desactivan animaciones/transiciones durante el muestreo; usan CSS real y un banner propio embebido para el hero. Las 82 muestras pendientes corresponden a posiciones fuera del área capturada (menús desplazados u otros elementos de layout); sus nombres y selectores se guardaron en JSON. **No prueban todas las interacciones ni sustituyen pruebas con fuentes ya descargadas.**

## 4. Decisiones

- Mantener el coral de marca `#E8501A`, introduciendo variantes accesibles `--coral-text` y `--coral-aa` para textos pequeños. Textos sobre imágenes con superficies oscuras semitransparentes de alta opacidad, no solo sombra.
- Sin CDN ni binarios de fuentes incluidos: descargar en build con versiones `@fontsource/inter@5.2.8` y `@fontsource/playfair-display@5.2.8`; tipografías de respaldo si la carga falla.
- No crear productos en arranque; `--simular` no requiere BD, importación real necesita ADMIN válido. Una fila con mismo nombre/categoría se actualiza solo si cambió; un producto previamente eliminado se detiene para decisión manual. Fotos existentes no se duplican.
- Con varias réplicas, reemplazar cuotas en memoria por Redis; los conteos actuales son por proceso. En producción son dos proxys; se define `TRUST_PROXY=2` y se preservan `Host` y `X-Forwarded-Proto` originales.
- Caddy HTTPS en Compose **solo** con `-f docker-compose.yml -f docker-compose.prod.yml` y versión Compose que soporte `!reset`, sin incluir override de desarrollo.

## 5. Desviaciones, comprobaciones externas y límites

El propietario **declaró** que la versión anterior compiló sin caché, con cuatro servicios, migración aplicada, login por rol y predicciones HTTP 200. **No hay registros adjuntos que permitan corroborarlo en este entorno**. La versión modificada actual no fue compilada ni ejecutada con Docker, PostgreSQL y Caddy aquí; tampoco se instaló la fuente mediante npm porque no hay paquetes cacheados. `docker compose config --quiet` y `docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet` quedan **NO EJECUTADOS** (no hay CLI Docker disponible). La sintaxis del override se revisó con PyYAML y un manejador para `!reset`: no sustituye Compose.

## 6. Discrepancias resueltas

- El lock adjunto sí tiene `is-arrayish`: el fallo local cambió a dependencia ausente **zip-stream**, lo cual es problema de caché sin conexión, no evidencia de inconsistencia del lock.
- En móvil, `.topbar-nav` fijo quedaba por encima del logo debido al contexto de un ancestro con `backdrop-filter`. Se corrigió con navegación móvil de scroll **contenido**, en flujo normal; conservando los IDs y pills.
- CORS en HTTPS requería preservar también puerto en `Host` y protocolo externo; se corrigió Nginx y se probó la lógica con casos Node.
- Se eliminó la dependencia visual de Google Fonts, que seguía en varios HTML heredados.

## 7. Pendientes y comandos del propietario

Ver `docs/DESPLIEGUE.md`, `docs/VERSION-INTEGRADA.md` y `docs/PENDIENTES-MEJORAS.md`. Prioridad: probar Docker nuevo, Fontsource, fuentes WOFF2 y cabeceras, importador en PostgreSQL de prueba, Caddy/HTTPS y backups/restauración; validar los 82 textos no rasterizados en dispositivo real, estados dinámicos y menús. Nunca usar la plantilla ficticia ni `data/processed/*.csv` como catálogo comercial.

```bash
# Local (desde raíz, con .env privado):
docker compose config --quiet
docker compose build --no-cache frontend backend ml-service
docker compose up -d
docker compose ps
curl -I http://localhost:8080/fonts/inter-latin-400-normal.woff2
# Producción, con DOMAIN y DNS/VPS preparados:
docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
curl -I https://DOMINIO_REAL/
```
