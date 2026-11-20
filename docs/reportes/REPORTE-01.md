# REPORTE-01 — Etapa 1: Docker + PostgreSQL

> **SEGUNDA REVISIÓN (12-11-2026):** bloqueantes Nginx, conversión de fechas SQLite, limpieza del ZIP y seed corregidos. Se ejecutaron Nginx real con backend simulado, pruebas SQLite legacy y validación de contraseña. **Sigue pendiente la ejecución en PostgreSQL real, el build Docker y la doble importación. No aprobar la Etapa 1 todavía.** Véase el anexo de correcciones al final.


**Fecha:** 12 de noviembre de 2026 · **Rama:** `feat/01-docker-postgres` · **Estado:** implementación preparada; **pendiente de validación real** con Docker/PostgreSQL. No afirmar que la migración ya se ejecutó.

## 1. Resumen (5 líneas)

1. Se auditó el respaldo autorizado, sus relaciones, roles y migraciones; las dos copias principales tienen SHA-256 idéntico y los 13 modelos coinciden con la fuente.
2. Se separaron `frontend/` y `backend/`, se prepararon Docker Compose, Nginx, PostgreSQL y volúmenes persistentes, sin alterar bases originales.
3. Se separaron los secretos JWT por rol, se eliminó el seed destructivo y se sustituyeron cuatro URLs fijas por rutas relativas, preservando los contratos de la API.
4. Se añadieron scripts de importación segura de SQLite, traslado de uploads, backups/restauración y documentación académica.
5. Se completaron pruebas estáticas, cinco pruebas JWT y verificación SQLite; **no se realizaron pruebas Docker/PG ni importación real** por limitaciones del entorno.

## 2. Archivos creados, modificados, archivados o excluidos

- **Nuevos:** `docker-compose.yml`, `docker-compose.override.yml`, `backend/Dockerfile`, `backend/scripts/start-container.js`, `frontend/Dockerfile`, `frontend/nginx.conf`, `backend/prisma/migrations/20261112000000_postgres_initial/migration.sql`, `backend/prisma/migrations/migration_lock.toml`, `.env.example` actualizado, `scripts/migrar-sqlite-a-postgres.py`, `scripts/requirements-migracion.txt`, `scripts/backup-db.{sh,ps1}`, `scripts/restore-db.{sh,ps1}`, `scripts/importar-uploads.{sh,ps1}`, `docs/schema-notas.md`, `docs/PROGRESO.md`, `docs/PENDIENTES-MEJORAS.md`, `docs/reportes/REPORTE-01.md`, `docs/reportes/CHECKLIST-01.md`, pruebas JWT.
- **Movidos preservando el historial mediante Git:** `src/` → `backend/src/`, `public/` → `frontend/`, `tests/` → `backend/tests/`, archivos principales de Node/Prisma a `backend/`, documentación v1 a `docs/README-V1.md`, migraciones SQLite históricas a `backend/prisma/legacy-sqlite-migrations/`.
- **Editados funcionalmente:** `backend/prisma/schema.prisma` (solo provider), `backend/prisma/seed.js` (upsert), `backend/src/app.js` (frontend absoluto, uploads configurable, health), `backend/src/config/multer.js` (carpeta configurable), `backend/src/modules/auth/auth.service.js` y `backend/src/middlewares/auth.js` (dos JWT), rutas de subida (autorización antes de escribir), `backend/package.json`/`package-lock.json` (sin dependencia `sqlite3`).
- **Cuatro cambios HTML estrictamente limitados** a la URL antigua: `frontend/cliente-login.html` (línea del `API`), `frontend/login.html`, `frontend/producto.html` y `frontend/index.html`. En los cuatro se reemplazó `http://localhost:3000` por cadena vacía para que las llamadas existentes formen `/api/...`. **No se modificó ningún JS externo del frontend.**
- **Retirados del seguimiento de Git sin borrarlos físicamente:** `test.db`, `jest-*` y archivos `temp_*`/`out.txt` de la raíz; utilidades antiguas potencialmente destructivas de `backend/scripts/legacy/` (51 archivos). Los archivos originales siguen en la extracción y en el ZIP recibido. Recomiendo consultar al propietario antes de su eliminación permanente.
- **Intactos:** todos los 13 archivos SQLite y sus `.bak` del ZIP, `prisma/test.db`, `prisma/dev.db`, `backups/db/...`, `.env` original, carpeta de imágenes local y sus ficheros.

## 3. Cómo probarlo y resultados observados

### 3.1 Auditoría de bases: **ejecutado y aprobado**

**Fuente:** `backups/db/dev.db..bak`. **Respaldo fechado:** `backups/db/dev.db.2026-08-03_09_29_51.bak`.

| Verificación | Resultado |
|---|---|
| SHA-256 del `.bak` vs fechado | Ambos: `bcca6797bce9de8cef96442b37c166122bae2439e2629afa29e101c263d35252` — **idénticos** |
| Último pedido | 2026-08-03 05:14:59 UTC, igual en las dos copias |
| Primera fecha de pedido | 2026-08-03 05:14:55 UTC |
| Última entrada de auditoría | 2026-08-03 09:22:49 UTC, igual en las dos copias |
| Cuentas de `Usuario` | 3 `ADMIN`, 21 `CLIENTE`, total 24 |
| Integridad SQLite | `PRAGMA integrity_check = ok` |
| Claves foráneas | `PRAGMA foreign_key_check` sin incidencias |
| Pedidos sin ítems / ítems huérfanos | 0 / 0 |
| Cupones, direcciones y favoritos huérfanos | 0 |
| Coincidencia columnas fuente/modelo | 13/13 modelos, ninguna columna faltante o extra |
| Imágenes referenciadas por la base | 8 referencias a `/uploads/...`, 8 archivos presentes, 0 URLs externas |

Metadatos de modificación **tal como venían en el ZIP**, sin zona horaria declarada: el `.bak` y el fechado indican `2026-08-03 05:22:48`, y `prisma/dev.db` indica `2026-08-03 05:31:10`. En `prisma/dev.db` hay 1 administrador, 0 categorías, 0 productos, 0 pedidos y 1 auditoría. Su última auditoría es posterior a la del respaldo. El seed v1 elimina categorías y usuarios y posteriormente crea **dos** categorías y un admin; la base actual tiene **cero** categorías. Por tanto, **no hay evidencia suficiente para atribuir el vaciado exclusivamente al seed**; las fechas son compatibles con una operación posterior, pero no prueban su causa. No se modificó ninguna de esas bases.

**Historial de migraciones:** se encontraron 10 entradas finalizadas en `_prisma_migrations`; las 9 carpetas SQL del repositorio están aplicadas. La entrada adicional `20260803120000_add_faq` no tiene SQL original versionado. La tabla `Pregunta` ya existe con todas sus columnas; no fue necesario alterar una copia ni inventar una migración. El esquema PostgreSQL se construyó desde el modelo final, sin reutilizar SQL de SQLite.

**Conteos del origen, sin datos personales:**

| Tabla | Filas origen | Filas PostgreSQL |
|---|---:|---|
| Usuario | 24 (3 admin, 21 clientes) | **Pendiente** |
| Categoria | 4 | **Pendiente** |
| Producto | 5 | **Pendiente** |
| FotoProducto | 4 | **Pendiente** |
| Banner | 4 | **Pendiente** |
| Pedido | 6 | **Pendiente** |
| ItemPedido | 6 | **Pendiente** |
| Direccion | 3 | **Pendiente** |
| Favorito | 0 | **Pendiente** |
| Cupon | 5 | **Pendiente** |
| SobreNosotros | 1 | **Pendiente** |
| Pregunta | 3 | **Pendiente** |
| LogAuditoria | 75 | **Pendiente** |

La comparación detallada de las 13 bases ya se había entregado en `tupperware-auditoria-sqlite.md` y `tupperware-auditoria-sqlite.csv` (archivos separados, no se versionan con esta etapa).

### 3.2 Baseline sin Docker: **intento realizado; bloqueado por Prisma**

Se preparó una instantánea limpia de `main` y se intentó levantar con variables temporales de prueba, sin usar ninguna base real. El proceso arrancó, pero al inicializar el cliente Prisma se detuvo por `PrismaClientInitializationError`: en `node_modules` de origen solo venía `query_engine-windows.dll.node`; este entorno requiere `debian-openssl-3.0.x`. También falló por el mismo motivo una prueba del backend reestructurado (HTTP = conexión no establecida). `npx prisma --version` intentó descargar su motor Linux, pero no había resolución DNS hacia `binaries.prisma.sh`. Docker y PostgreSQL no están instalados en este entorno.

**Consecuencia:** no afirmar que funcionan los flujos de login admin/cliente, catálogo, favoritos, direcciones, pedidos, cupones, banners, reportes y auditoría. Solo se comprobó su existencia mediante código/rutas. Los diez flujos se marcan **pendientes de pruebas de ejecución real**, no aprobados.

### 3.3 Pruebas realmente ejecutadas

```bash
python scripts/migrar-sqlite-a-postgres.py --origen backups/db/dev.db..bak --solo-verificar
# Aprobado; 13 tablas, integridad, sin cambios en archivo fuente.
cd backend && npm run test:security
# Aprobado: 5/5 pruebas de firmas y roles JWT.
find backend/src backend/tests backend/scripts -name '*.js' -not -path '*/legacy/*' -exec node --check {} \;
# Aprobado: sintaxis del JS (excluidas utilidades históricas).
```

También se interpretaron correctamente ambos YAML de Compose con PyYAML, y se comprobó que no quedan URLs `localhost:3000` en HTML/JS del frontend. Se comprobó que `backend/package-lock.json` ya no contiene `sqlite3` y que ninguna base ni `.env` se encuentra entre los archivos actualmente versionados.

### 3.4 Pruebas de aceptación **pendientes de ejecutar en un equipo con Docker**

```bash
cp .env.example .env
# Configurar secretos únicos y establecer RUN_INITIAL_SEED=false para importar respaldo.
docker compose up --build -d
curl -f http://localhost:8080/api/health
python -m pip install -r scripts/requirements-migracion.txt
python scripts/migrar-sqlite-a-postgres.py --origen backups/db/dev.db..bak --importar
python scripts/migrar-sqlite-a-postgres.py --origen backups/db/dev.db..bak --importar # segunda vez, 0 nuevas
bash scripts/importar-uploads.sh uploads
bash scripts/backup-db.sh
# Detener backend y ensayar restauración sobre una base de prueba separada.
```

**Resultado esperado, todavía no observado:** migración aplicada sin drift, conteos finales iguales a origen en base limpia, FKs sin roturas, imágenes disponibles, login y demás funciones intactas, archivos persistentes tras `down/up` y backup/restore válidos.

## 4. Decisiones y motivos

1. Se priorizó el `.bak` expresamente aprobado; el fechado es idéntico, sin desempate por fechas. Se mantuvieron todas las demás bases.
2. Se preparó **una sola migración base PostgreSQL** desde los 13 modelos finales; las migraciones SQLite fueron archivadas intactas. No se crearon campos obligatorios ni se renombraron tablas.
3. `Float` se conserva para precios JSON numéricos. Fechas SQLite de milisegundos se transforman a timestamp UTC. PostgreSQL aplica FKs y seriales. El EDA posterior usa datos sintéticos, nunca PII.
4. Se conservan todos los endpoints y las rutas históricas de imágenes; 02 hará la normalización de WebP y seguridad adicional.
5. Se usa una clave para admin y otra para clientes. Los tokens antiguos deben renovarse; se rechaza cualquier cliente que intente usar credenciales/rol administrativos.
6. El seed no modifica datos históricos y no corre automáticamente en producción. Las categorías base se crean por upsert; el usuario admin solo si no existe el teléfono configurado.
7. La importación ejecuta validación en copia, transacción única, comparación de IDs y contenido, y rollback por conflicto; prohíbe inventar registros faltantes.
8. No se borraron archivos originales; se dejó un inventario de artefactos excluidos del seguimiento para revisión del propietario.

## 5. Desviaciones del contrato

- **No se completó una migración real ni el backup/restore en PostgreSQL** por no disponer de Docker/Postgres ni del motor Linux de Prisma. Se entrega código y procedimiento, no un certificado de funcionamiento.
- La migración SQL PostgreSQL fue **redactada desde el esquema** y necesita verificación con el motor Prisma/Linux en Docker (no se pudo generar automáticamente con el engine Windows del ZIP). Posible drift por comprobar antes de producción.
- No se reconstruyó el misterioso SQL `20260803120000_add_faq`, porque no existe en el repositorio y las columnas resultantes sí están presentes.
- El contenido histórico de scripts de mantenimiento queda como archivo local privado fuera del seguimiento; no se ejecutó ningún script destructivo ni se eliminó un archivo físico.
- La base usada por los tests v1 era SQLite; se añadió un guard para exigir una base de PostgreSQL **dedicada a pruebas** y actualizar los tokens de test. El conjunto Jest completo no pudo ejecutarse.

## 6. Discrepancias entre documento maestro y repositorio real

- Estructura original sin separación `frontend/`/`backend/`; 13 modelos Prisma con SQLite, 9 archivos SQL de migraciones pero 10 entradas en el historial del backup.
- 24 usuarios totales no son 24 clientes: 3 son administradores y 21 clientes.
- Las cuatro referencias a localhost están en scripts inline de páginas HTML, no archivos JS independientes.
- Carpeta de banners histórica `uploads/banner/` (singular), no `uploads/banners/` (plural) de la propuesta v2.
- `node_modules` adjunto es de **Windows**; no arranca directamente en Linux por motor Prisma faltante.
- Las funciones de cupones, direcciones, favoritos, reportes y auditoría **ya existen** y deben ser preservadas en la migración.
- Los tests históricos se basaban en SQLite y tokens firmados con un mismo secreto. Fueron ajustados, pero queda validación real.
- El repo contenía `.git` y un `test.db` versionado, además de resultados de Jest y herramientas temporales versionadas; fueron excluidos de seguimiento sin borrar sus copias del área de trabajo.

## 7. Pendientes, riesgos y mejoras sugeridas

- Validar `docker compose config` y construir la imagen backend y frontend con las versiones fijadas.
- Probar que `prisma migrate deploy` crea correctamente todo el esquema y que `prisma migrate status` no detecta drift, sobre Postgres limpio.
- Ejecutar importador con el respaldo autorizado, registrar todos los **conteos PostgreSQL**, y repetir para probar idempotencia. No dejar datos de prueba mezclados con las cuentas.
- Recorrer los flujos reales y sus pantallas, usar teléfono real para verificar responsive en etapa 03 y revisar imágenes originales al completar 02.
- Verificar subida de imágenes, persistencia tras reinicios, restore en un entorno aislado y backup con sus scripts Bash/PowerShell.
- Ejecutar Jest sobre base `tupperware_test` independiente; revisar posibles expectativas v1 incompatibles con separación de tokens.
- Revisar y rotar posibles contraseñas/secretos escritos en utilidades históricas antes de reutilizarlas; no publicarlas.
- No desplegar a Internet sin HTTPS, contraseñas aleatorias, control de CORS y validación real de archivos subida (etapa 02).
- Puntos de control detallados en `docs/reportes/CHECKLIST-01.md` y `docs/PENDIENTES-MEJORAS.md`.

**Estado de cierre:** se detiene la implementación de la Etapa 1 para revisión. **No aprobar como terminada** hasta ejecutar y registrar las verificaciones pendientes en Docker/PostgreSQL.

---

## ANEXO · Segunda revisión de la Etapa 1 (12 de noviembre de 2026)

### Corrección 1: Nginx, uploads y cabeceras

- **Modificado:** `frontend/nginx.conf`: prefijos `location ^~ /uploads/` y `location ^~ /api/` para que las expresiones regulares de recursos estáticos no interrumpan el proxy.
- **Nuevo:** `frontend/security-headers.conf`, incluido en `server` y en todos los `location` que definen sus propios `add_header` (caché, HTML, estáticos, API, uploads). Se comprueban `X-Content-Type-Options`, `X-Frame-Options` y `Referrer-Policy`, incluso en errores 404.
- **Modificados/nuevos:** `frontend/Dockerfile` y `frontend/.dockerignore`: la configuración queda en `/etc/nginx/` y se usan `COPY *.html`, `COPY css/`, `COPY js/` y `COPY admin/` como lista blanca en vez de `COPY .`; `.dockerignore` excluye temporales y dotfiles, pero conserva ambos `.conf` en el contexto para su copia directa a `/etc/nginx/`. Se prohíben además `/nginx.conf`, `/.dockerignore`, `/Dockerfile`, `/security-headers.conf` y rutas ocultas como defensa en profundidad.
- **Prueba real ejecutada:** `python -m unittest discover -s tests -p 'test_nginx_integracion.py' -v` → **4/4 aprobadas** (3 HTTP con Nginx real y 1 inspección de Dockerfile). Utilizó **Nginx 1.26.3 real (host Linux)** y un backend HTTP simulado; comprobó `/uploads/x.jpg`, `/uploads/x.png`, `/uploads/x.webp`, `/api/health`, HTML, CSS, JS, 404, cabeceras y bloqueos.
- **No probado:** construcción y arranque de la imagen `nginxinc/nginx-unprivileged` en Docker; la prueba transpone únicamente la dirección de escucha, la ruta de archivos y el destino del proxy a puertos locales para ejecutarla sin Docker.

### Corrección 2: fechas SQLite, preflight y prueba de importación

- **Modificado:** `scripts/migrar-sqlite-a-postgres.py`: `fecha_utc()` reconoce epoch en milisegundos entero/numérico y fechas textuales `YYYY-MM-DD HH:MM:SS[.fracción]`, `YYYY-MM-DDTHH:MM:SS[.fracción][Z|desfase]`. Se normalizan a UTC y precisión de milisegundos de PostgreSQL `TIMESTAMP(3)`.
- `--solo-verificar` ahora **lee todas las filas y ejecuta `transformar()`** para cada una de las 13 tablas, sin conectar con PostgreSQL y sin alterar el respaldo.
- **Prueba real ejecutada:** reconstrucción de una SQLite temporal aplicando las nueve migraciones antiguas y comprobación del registro de `SobreNosotros` que la migración inserta con `CURRENT_TIMESTAMP` textual. La verificación pasó, incluidos conteos de `ItemPedido`, y el checksum del SQLite de prueba quedó igual. Otra prueba alteró una fecha en la SQLite sintética y confirmó que la verificación devuelve error.
- **Prueba real ejecutada:** `python scripts/migrar-sqlite-a-postgres.py --origen <respaldo_autorizado> --solo-verificar` pasó: **13 tablas, todas las filas transformadas, incluidos 1 `SobreNosotros` y 75 `LogAuditoria`**. No hay datos personales en los logs ni cambios en el `.bak`.
- **Preparada, pero NO EJECUTADA:** `tests/test_migracion_postgres_integracion.py` requiere una base de PostgreSQL dedicada terminada en `_test`, vacía, y `psycopg`. Ejecuta **dos importaciones reales**, compara conteos tras ambas, verifica FKs y confirma con `nextval()` que los siguientes ID de las 12 tablas seriales superan sus máximos. Se omite automáticamente si falta `TUPPERWARE_TEST_PG_DSN` o `psycopg`.
- **Motivo:** en este contenedor de trabajo no hay Docker ni servidor PostgreSQL ni `psycopg`; un intento de actualizar las listas APT caducó sin instalar paquetes. **No se afirma** que PostgreSQL haya recibido registros, que la doble importación haya pasado ni que se hayan verificado secuencias en PostgreSQL.

### Corrección 3: limpieza y revisión de privacidad

Se excluyeron del ZIP corregido (sin borrar originales del material entregado por el usuario): **todos los `tmp_*`, `test_auth.js`, la carpeta `exports/` y todos los `backend/test_*.png` o `backend/test_*.json`**. `.gitignore` se amplió con esos patrones. La carpeta `exports/` original contiene **6 archivos** de prueba/reporte (PDF y XLSX). Una revisión automatizada de su texto no identificó coincidencias exactas con nombres o teléfonos de los 21 clientes del `.bak` autorizado, ni patrones reconocibles de teléfonos bolivianos o correo electrónico. **No se puede demostrar que ningún contenido corresponda a datos reales solo con esos indicios**: por precaución no se publica nada de `exports/`, y se recomienda tratar los originales como privados.

Revisión de `tmp_probe_cupones.js` y `test_auth.js`: contienen valores fijados en código para pruebas de autenticación; **no se detectaron coincidencias de teléfonos o nombres con las cuentas del respaldo**, ni evidencia inequívoca de credenciales reales. La condición de prueba no garantiza que esas claves no se hayan reutilizado en algún entorno. **No se muestran valores** y ambos archivos quedan excluidos. Conviene rotar cualquier credencial reutilizada fuera del proyecto.

**No se han alterado ni borrado** las bases SQLite, las copias de respaldo, los archivos de `exports/` originales ni los scripts históricos del usuario.

### Corrección 4: entorno, seed y README

- `.env.example` queda con **`RUN_INITIAL_SEED=false`**.
- `backend/prisma/seed.js` valida `SEED_ADMIN_PASSWORD` **antes de escribir nada**: rechaza el valor de ejemplo, prefijos típicos de marcador y claves de menos de 12 caracteres. Nuevos: `backend/prisma/validar-clave-seed.js` y `backend/tests/seed-validacion.test.js`. **Prueba real ejecutada:** `node --test backend/tests/seed-validacion.test.js` → **4/4 aprobadas**, sin base de datos y sin crear administradores.
- `README.md` prohíbe expresamente `@ / # ? :` en `POSTGRES_PASSWORD` para la configuración que forma una URL sin codificación. Aclara que el importador corre en el host y necesita el puerto **5432 publicado solo con `docker-compose.override.yml` de desarrollo**; producción mantiene la base sin publicar.

### Matriz de evidencia actualizada

| Prueba | Resultado de esta revisión |
|---|---|
| Nginx real + backend simulado (3) y Dockerfile (1) | **EJECUTADA: 4/4 aprobadas** |
| SQLite legacy de nueve migraciones, `CURRENT_TIMESTAMP` textual, preflight | **EJECUTADA: 3/3 aprobadas** |
| Seed: rechazo de claves débiles/ejemplo | **EJECUTADA: 4/4 aprobadas** |
| Respaldo autorizado, preflight de las 13 tablas | **EJECUTADA: aprobado** |
| Importación PostgreSQL real por primera y segunda vez; IDs seriales | **NO EJECUTADA**, prueba de integración preparada |
| Docker Compose, imagen Nginx no-root y backend completo | **NO EJECUTADA** |
| Persistencia, backups/restauración, flujos end-to-end | **NO EJECUTADA** |

### Verificación adicional del paquete exportado

Se extrajo el ZIP limpio en un **directorio nuevo** y se ejecutó nuevamente `python -m unittest discover -s tests -v`: **7 aprobadas y 1 omitida (PostgreSQL ausente)**. También se ejecutó `node --test backend/tests/seed-validacion.test.js`: **4 aprobadas**. `node --check` sobre el seed y `python -m py_compile` sobre el migrador finalizaron sin errores. La nueva entrega contiene 147 archivos de código/documentación y no contiene rutas prohibidas según la comprobación automática del ZIP.

**Decisión de cierre tras la segunda revisión:** etapa 1 **NO aprobada** hasta observar la doble importación real en PostgreSQL, los conteos iguales, los IDs seriales avanzados, el build Docker y los flujos completos.
