# Checklist — revisión final 15/11/2026

| Criterio | Resultado y evidencia |
|---|---|
| Playfair italic 400/700 latin y latin-ext | **OK estático**: 4 reglas; Dockerfile copia WOFF2 con nombres verificables |
| Pesos mínimos y fuente sin CDN | **OK estático**: 16 reglas font-face, archivos fuente no incluidos en el ZIP |
| Build Docker de fuentes | **PENDIENTE** (Docker no disponible) |
| HSTS 300 sin flags de subdominio/preload | **OK estático** `Caddyfile`; HTTPS real pendiente |
| Una sola Cache-Control `/fonts/` | **OK estático** `frontend/nginx.conf` |
| 17 páginas y estados interactivos contraste | **OK local**, Chromium: 34 vistas, 669 textos, 0 fallos, 0 indeterminados; ver JSON |
| Menú hamburguesa | **OK local**, `header.js` real; resto de JS/API simulado o ausente |
| FAQ y slides | **OK visual en CSS**, se usan textos FAQ de ejemplo y fotos propias del seed |
| Scroll general | **EJERCITADO**, pero sin nueva rasterización de elementos fijos al desplazarse |
| Accesibilidad con fuentes reales en Docker | **PENDIENTE** |
| Rol READ-ONLY, solo cuatro tablas y columnas permitidas | **OK revisión estática**, PostgreSQL real pendiente |
| PII en SELECT de `Pedido` | **Mitigado por grants de columnas**, pendiente verificar privilegios efectivos en DB |
| Agregación pure/real, descuentos y cancelación | **OK local**, 8 pruebas Python sin PostgreSQL |
| Meses cerrados, 24 mínimo y meses con cero | **OK local**, incluidos tests de fechas y modo insuficiente |
| Modo CSV por defecto y DB opcional | **OK estático** Compose + FastAPI |
| API y modelos CSV existentes | **OK local** 6 pruebas FastAPI |
| Panel fuentes real/sintético, no mezcladas | **OK local** 4 pruebas Playwright con JS real y fetch simulado |
| Pruebas revisión compuestas | **27/27 OK** con comando reproducible del reporte |
| SQL con PostgreSQL del propietario | **PENDIENTE**; instrucciones en `docs/DESPLIEGUE.md` |
| Docker Compose config, build, healthchecks | **PENDIENTE** en esta revisión; no se atribuye a la versión anterior |
| ZIP sin secretos, BDs, cachés ni dependencias | **Inspección de archivo ZIP al empaquetar** |

**Repetición final de auditoría:** INTERRUMPIDA POR TIEMPO; el dato de 669/0/0
corresponde a la última ejecución completa anterior. No reemplaza una prueba
con los WOFF2 servidos por Docker.
