> **Actualización más reciente:** ver `REPORTE-ENDURECIMIENTO-FINAL.md` y `CHECKLIST-ENDURECIMIENTO-FINAL.md`. Este archivo conserva las observaciones de la entrega anterior y no refleja por sí solo los cambios posteriores.

# REPORTE FINAL · Versión integrada TupperWare Yacuiba v2

Fecha: 14 de noviembre de 2026. Base: ZIP aprobado Checkpoint A.2. No se modificaron las bases de datos de origen.

## 1. Resumen

Se integró la Etapa 4 responsive (16 HTML originales + panel nuevo) y la Etapa 5 de predicción sintética con FastAPI, validación temporal y visualización SVG. Se agregaron medidas de login faltante con bcrypt y limitador basado en fallos. El proyecto se empaqueta sin secretos ni datos reales. **No hay aprobación del paquete completo en Docker**.

## 2. Archivos creados o modificados

- `backend/src/modules/auth/auth.service.js`: comparación bcrypt contra hash dummy cuando no existe el usuario.
- `backend/src/middlewares/login-rate-limit.js`, `backend/src/modules/auth/auth.controller.js`: contar solo fallos y reiniciar al éxito.
- `backend/src/modules/predicciones/predicciones.routes.js` y línea de montaje en `backend/src/app.js`: proxy JWT ADMIN, 400/503 y timeout 10s.
- `backend/tests/login-regresion.node.test.js`, `backend/tests/predicciones.node.test.js`: pruebas sin motor Prisma.
- `frontend/css/responsive-v2.css`, HTML públicos y 6 HTML admin: responsive y nav homogéneo, logo, reporte con nombre visible, botón Predicciones. Se conservaron los JS existentes sin editarlos.
- `frontend/admin/predicciones.html`, `frontend/js/predicciones.js`, `frontend/css/predicciones.css`, `frontend/data-demo/serie-mensual.json` y `serie-mensual-categoria.json`: panel e histórico sintético (no datos reales).
- `ml-service/`: FastAPI, comparación temporal seasonal naive/ETS/Ridge, modelos por categoría, metadatos y pronósticos persistidos, pruebas y Dockerfile sin root.
- `docker-compose.yml`: nuevo servicio interno ml-service con datos CSV `:ro` y volumen `ml_models`.
- `docs/VERSION-INTEGRADA.md`, `docs/guia-de-estilo.md`, `docs/PENDIENTES-MEJORAS.md`, reportes, checklist y capturas.

## 3. Pruebas ejecutadas (resultado real)

| Comando o verificación | Resultado |
|---|---|
| `NODE_PATH=... NODE_ENV=test ... node --test tests/*.node.test.js` en backend | **25/25** aprobadas con dependencias externas recuperadas y almacén de prueba, sin motor Prisma |
| `cd ml-service && DATA_DIR=../data/processed MODEL_DIR=/tmp/... PYTHONPATH=. pytest -q tests/test_service.py` | **6/6** aprobadas |
| `python -m pytest -q data/tests tests/test_procesar_imagenes.py tests/test_migracion_sqlite.py tests/browser/test_selectores.py tests/browser/test_predicciones_playwright.py` | **57** pruebas + **10** subpruebas aprobadas |
| `python -m pytest -q tests/browser/test_menu_real.py` | **1** prueba aprobada, menú móvil con `header.js` real y simulación de almacenamiento |
| `python tests/browser/auditar_responsive.py` | **85/85** combinaciones evaluadas: 0 desbordes, 0 inputs pequeños, 0 objetivos táctiles pequeños, 0 errores de consola **con red simulada** |
| `python tests/browser/auditar_contraste.py` | 370 muestras de texto evaluadas, **105 fallos** de contraste detectados y 240 muestras indeterminadas. AA **NO** aprobado |
| `python -m pytest -q tests/browser/test_selectores.py` | **3/3**, preservación de IDs y `data-*` estáticos, nav idéntico en 7 páginas |
| `python -c 'import yaml; print(yaml.safe_load(open("docker-compose.yml")))'` | YAML leído, 4 servicios y 3 volúmenes identificados |
| `cd backend && npm ci --ignore-scripts --offline --no-audit --no-fund` | **FALLÓ**: `is-arrayish` no disponible en caché |
| `cd frontend && npm install ... @fontsource/... chart.js` | **FALLÓ**: DNS `EAI_AGAIN` hacia registry.npmjs.org |

Pruebas Python ejecutadas con dependencias instaladas en el entorno de ejecución actual; no se validó instalación desde PyPI en entorno nuevo. Playwright empleó Chromium real y JavaScript existente con fetch y solicitudes CDN **simulados**; no equivale a una navegación con backend real. Los resultados de la auditoría están en `docs/reportes/auditoria-responsive.json` y `docs/reportes/auditoria-contraste.json`.

### Resultados del modelo (dataset sintético, 12 orígenes)

- Seasonal naive: MAE **2944,29 Bs**, RMSE **3337,75 Bs**, sMAPE **17,91 %**.
- ETS multiplicativo elegido: MAE **1709,20 Bs**, RMSE **1978,43 Bs**, sMAPE **9,95 %**.
- Los intervalos usan el percentil 90 de residuos absolutos de validación. La selección se almacena en el volumen `ml_models` junto con los 12 pronósticos por grupo, metadatos y métricas. **No es una predicción respaldada por historial real.**

## 4. Decisiones adoptadas

- Menú admin con 10 pills (9 destinos originales + Predicciones) con scroll interno en móvil; se mantiene el `header.js` público.
- Panel con SVG nativo para no depender de Chart.js o CDN bloqueado. Se mantiene el diseño Playfair/Inter con fallbacks, pero fuentes npm **no se pudieron instalar**.
- `DATA_SOURCE=csv`, `DATASET_SINTETICO=true`. `DATA_SOURCE=db` documentado como extensión opcional y no implementada; ningún CSV sintético se carga a PostgreSQL.
- Modelos simples con comparación rolling origin; si otro modelo no supera claramente el baseline, se conserva baseline.
- Valores CSS de alto contraste donde es posible, pero la auditoría aún detecta fallos (ver pendientes).

## 5. Desviaciones respecto del contrato

1. **Lock corregido ausente**: no apareció un adjunto independiente `package-lock.json` en los archivos disponibles. Se conservó el incluido en A.2 sin fingir un reemplazo.
2. **Dependencias frontend npm**: no descargadas; se usa SVG en lugar de Chart.js y tipografías con fallbacks.
3. **Contraste AA**: no aprobado; reporte de fallos adjunto. La verificación por pixel contra fotografías necesita complemento manual.
4. **Docker**: no instalado aquí, sin `docker compose config --quiet`, build ni pytest en contenedor; todos pendientes para el propietario.
5. **Sin evidencia de tiempos del login en PostgreSQL real**: bcrypt dummy sí se comprobó con test de comparación, no con benchmark en servidor.

## 6. Discrepancias

La fuente SQLite autorizada contiene registros QA, no ventas reales; el dataset analítico y la predicción siguen siendo sintéticos. La comprobación previa de Docker «funcionaba» es exclusivamente declaración del propietario de una versión anterior; no autoriza afirmar que esta versión integrada funcione en su infraestructura.

## 7. Pendientes, riesgos y cómo verificarlos

Leer `docs/VERSION-INTEGRADA.md` (tabla «NO VERIFICADO EN DOCKER REAL») y `docs/PENDIENTES-MEJORAS.md`. Antes de producción: aplicar lock correcto, ejecutar `npm ci`, `docker compose config --quiet`, build, crear administrador real, validar sesiones, subir imágenes y comprobar persistencia tras reinicio. Resolver los fallos AA y revisar UI en dispositivo físico.
