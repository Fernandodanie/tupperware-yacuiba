# Checklist — v2 endurecida (14/11/2026)

Marcar **solo evidencia local**. Una prueba de componentes/mocks no certifica despliegue real.

## A. Accesibilidad y fuentes

- [x] Auditoría contrastes en 17 HTML × 390/1440: **640 evaluados, 0 fallos medidos** (`docs/reportes/auditoria-contraste.json`).
- [ ] **82 muestras indeterminadas** fuera de área capturada: pendientes de verificar en estado visible, con desplazamiento, contenido real y fuente compilada. El JSON lista texto/selector/motivo.
- [x] Reglas de contraste para grande ≥3:1 y normal ≥4,5:1, fondo real por rasterización incluyendo hero (script ejecutado).
- [x] 85 combinaciones responsive (cinco tamaños × 17 páginas), sin desbordes/inputs pequeños/objetivos táctiles pequeños/errores detectados.
- [x] Sin referencias a Google Fonts en los 17 HTML ni CSS, verificación automatizada.
- [x] @font-face latin/latin-ext WOFF2 16 archivos, versiones exactas en Dockerfile y caché `/fonts/` en nginx (revisión estática).
- [ ] `docker compose build --no-cache frontend` y servir WOFF2 **NO EJECUTADO**; requiere npm en entorno Docker.

## B. Backend y protección

- [x] CORS mismo origen, casos HTTPS proxy, orígenes rechazados: 3/3 Node.
- [x] Sin X-Powered-By (`app.disable`), respuesta JSON/urlencoded limitada 64KB, revisión estática.
- [x] Rate limit registro 5/hora e imágenes 20/15min por IP con Retry-After: 2/2 Node.
- [x] Login existente mantiene sus propias cuotas de **fallos** y sesiones separadas (no se modificó en esta entrega).
- [x] CSP Report-Only emitida por Nginx real, sin impedir el sitio; cabeceras/proxy: 4 pruebas y 15 subpruebas.
- [x] Healthchecks frontend y ML presentes y `depends_on backend: service_healthy`: verificación YAML.
- [ ] Comprobar el origen y `req.ip` reales detrás de Caddy/Nginx con HTTP HTTPS y varias IP (NO EJECUTADO).

## C. Catálogo real

- [x] Importador CSV, idempotencia con almacén simulado, fotos y validación: 5/5 Node.
- [x] `--simular` en plantilla de 5 filas ficticias, **0 escrituras**.
- [x] Fotos mediante Sharp existente cuando no hay imagen previa; rutas relativas dentro de `fotos/` y archivos no symlink.
- [ ] Importación real 2 veces en PostgreSQL, creación de categorías y fotos persistidas (NO EJECUTADO).
- [x] No se cargaron productos ficticios o dataset sintético en Postgres.

## D. Producción y documentación

- [x] Archivo Compose prod con Caddy HTTPS, puertos públicos solo 80/443, sin 5432, healthchecks, límites de recursos; revisado con PyYAML.
- [ ] `docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet` (NO EJECUTADO: Docker CLI ausente).
- [ ] Build, arranque, certificado HTTPS, renovación TLS, backups programados/restauración (NO EJECUTADOS).
- [x] README, VERSION-INTEGRADA, DESPLIEGUE, PENDIENTES actualizados.
- [x] JWT y contratos de API/ML no modificados; frontend JS existente intacto.
- [ ] Prueba completa backend: cuatro suites pendientes por Sharp ausente en la instalación histórica local; regresión larga Python agotó tiempo sin resultado final.
- [x] ZIP sin `.env`, SQLite, `.bak`, `.dump`, `node_modules`, cachés ni imágenes QA (verificación al generar ZIP).
