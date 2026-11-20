# Progreso — Tupperware Yacuiba v2

## Etapa 1 — Docker y PostgreSQL

- Fuente autorizada: `backups/db/dev.db..bak`, **solo mediante copia**.
- Respaldo fechado: SHA-256 idéntico al `.bak`; no hay diferencia en el último pedido ni auditoría.
- Migraciones históricas: diez registradas en la fuente, nueve carpetas disponibles. La migración `20260803120000_add_faq` no tiene SQL archivado; las columnas vigentes de `Pregunta` sí existen.
- Sin eliminación ni modificación de bases originales; `prisma/test.db` excluida.
- Los datos reales no se usarán para EDA (dataset sintético en etapa 04).
- Próximo control: pruebas de ejecución con Docker Desktop y PostgreSQL; consultar `docs/reportes/REPORTE-01.md`.

## Decisiones y bloqueos

- Se conservan IDs, rutas de API y modelos actuales. La ruta histórica `/uploads/banner/` se preserva temporalmente por compatibilidad.
- No borrar ni mover archivos originales privados; se retiran del seguimiento de Git los artefactos de prueba, sin eliminarlos del disco.
- La validación con Docker queda condicionada a un entorno que lo tenga instalado.

## Segunda revisión de Etapa 1 (12-11-2026)

- Configuración `nginx` reparada, cabeceras compartidas y configuración no pública; 4/4 tests Nginx (3 reales con backend simulado y 1 Dockerfile) pasados.
- Importador SQLite: conversión de `CURRENT_TIMESTAMP` y de fechas ISO/milisegundos; preflight sobre todas las filas probado con las nueve migraciones legacy (3/3 tests).
- Seed por defecto desactivado; 4/4 tests Node de contraseña aprobados.
- Entregable de código sin scripts temporales, exportaciones PDF/XLSX de prueba ni imágenes de test.
- **Pendiente bloqueante:** prueba real de doble importación, conteos e IDs en PostgreSQL (se incluyó test automático que exige DB vacía de pruebas terminada en `_test`).
- **Pendiente:** build Docker, persistencia, backup/restore, recorridos funcionales.
- Mantener Etapa 1 bajo revisión; no iniciar Etapa 2.

## Etapa 2 — Dataset sintético y EDA

- **Aprobada por el propietario.** Catálogo 100 % sintético; defectos detectados sin usar el manifiesto; pruebas y notebook reproducidos. El proyecto integrado incorpora todo `data/` y `docs/reportes/REPORTE-02.md`.

## Etapa 3 — Imágenes, Parte A y Punto de control A

- **Parte A aprobada por el propietario.** Banco de candidatas libres aún pendiente de descarga y procesador Python aprobado; se conserva su documentación.
- Se inventariaron 21 imágenes aportadas y se eligieron seis banners editados (excluida serie 7 por marca ajena). Salidas WebP y miniaturas preparadas.
- **Punto de control A (13-11-2026):** login admin mejorado y script manual de creación/restablecimiento; backend de imágenes con Sharp y semilla manual idempotente. Ver `docs/reportes/REPORTE-PUNTO-A.md`.
- **Declaración sin evidencia:** el propietario dijo que Docker «funcionaba» salvo el acceso administrativo. No se recibieron captura ni logs; no se ha ejecutado Docker/Prisma aquí.
- **Siguiente paso:** revisión y autorización del propietario. No comenzar Punto B (responsive) ni Etapa 5 hasta recibir «continúa».


## Checkpoint A.2 (13-11-2026)

- Separados login ADMIN/CLIENTE por endpoint y `localStorage`; logout independiente, guardias admin y `api.js` mínimos.
- Auditoría con identidad y sesión, teléfono enmascarado, límite de intentos con IP a través de Nginx.
- Actualizada recomendación de banners y revisado texto hero a 1440/390 con Chromium.
- Pruebas: Node 15/15 y Playwright 7/7 con API simulada. No se ejecutó Docker/Prisma/PostgreSQL.
- `package-lock.json` corregido anunciado no se recibió; `npm ci` falló por EAI_AGAIN/ENOTCACHED. Ver reporte A.2.
- Siguiente: revisión del propietario; **no** iniciar Checkpoint B/C sin autorización.


## 2026-11-14 — Versión integrada (sin despliegue confirmado)
- Etapa 4: CSS responsive, 7 menús admin unificados, página Predicciones añadida; pruebas con mock. Contraste AA pendiente.
- Etapa 5: FastAPI/ETS/Ridge/baseline, volumen `ml_models`, panel SVG. Solo datos sintéticos CSV.
- Ver `docs/reportes/REPORTE-INTEGRADO.md` y `docs/PENDIENTES-MEJORAS.md`.


### 2026-11-15 — Revisión ML con histórico
- URL para psycopg corregida, cierre de ventas por America/La_Paz + ML_DIAS_CIERRE.
- Historial real al panel con 0–23 meses y estimación preliminar optativa.
- Lectura ML con permisos por columna, scripts de verificación y prueba PG aislada.
- 18 declaraciones de fuentes; pendiente build Docker real/psycopg.
- Revisar `docs/reportes/REPORTE-HISTORIAL-ML-20261115.md` antes de integrar.


### 15/11/2026 — Cierre funcional documental y seguridad ML
- Scripts del rol endurecidos contra contraseñas vacías/cortas; envío por stdin y estado de hash presente.
- Panel con rótulo de pedidos entregados y regla de cierre.
- Guía `docs/VALIDACION-FINAL.md` creada para validación del propietario.
- No se desplegó ni se alteró la base; pruebas de psql real pendientes.

## 17-11-2026 — Importación de material del propietario (pendiente de despliegue)

Preparados CSV de 54 productos/4 categorías en Bs y borrador, Excel para revisión, paquete ficticio anonimizado y pruebas. Los 134 clientes ficticios no se cargan a producción. 14 referencias visuales PDF aisladas y pendientes de permiso. Sin cambios a Prisma, frontend ni API. Falta la ejecución en Docker real y revisión de los datos comerciales.
