# Checklist — Parte 98, Etapa 01

**Fecha de control:** 12-11-2026. **Rama:** `feat/01-docker-postgres`.

## A. Para toda entrega

- [x] Rama aislada creada desde `main` de la copia recibida (`feat/01-docker-postgres`); sin push.
- [x] Se limitó el código funcional a estructura y necesidades de la etapa 01, con cuatro cambios inline autorizados del frontend. Se verificó `git diff`.
- [x] No se publican `.env`, `.db`, `.bak`, `node_modules`, backups ni archivos temporales nuevos. Archivo `.gitignore` ampliado. Las utilidades viejas quedan fuera de distribución Git.
- [x] `.env.example` con marcadores, sin secretos reales; tokens de administración y clientes separados. Pruebas 5/5.
- [x] Documentación y comentarios nuevos en español; reporte en siete secciones.
- [ ] Dependencias nuevas: fijadas en scripts/requirements-migracion.txt, pero aún sin probar instalación en entorno limpio.
- [ ] Entorno limpio Linux/Windows con Docker, Postgres y Prisma: **no disponible aquí**.
- [x] Contratos API/IDs/clases existentes conservados. A excepción de las cuatro URLs inline autorizadas.

## B. Docker + PostgreSQL

- [ ] Clon limpio y `docker compose up --build` funcional — **pendiente Docker**.
- [ ] `docker compose down` y `up` preservan productos/banners/pedidos/imágenes — **pendiente Docker**.
- [x] Solo frontend publica 8080 en Compose de producción; db/backend son internos. El override de desarrollo expone Postgres solo en localhost. **Confirmado por inspección YAML, no mediante runtime**.
- [x] SQLite fuera del ORM de producción y de dependencias backend; `.db` no versionado. Migración desde SQLite permanece en herramienta independiente de un solo uso.
- [x] Precios `Float` preservados como números JSON por diseño; no se introdujo `Decimal`. **No probado en API PostgreSQL**.
- [x] No se usaba búsqueda Prisma con `contains`; normalización de categorías existente revisada. **No probado en runtime**.
- [ ] Backup y restauración de punta a punta probados — **pendiente Docker/PostgreSQL**.
- [ ] Backend/frontend no root y con healthchecks — definidos en Dockerfile/Compose, **sin verificar build/runtime**.
- [ ] PostgreSQL realmente poblado con 13 tablas y conteos completos — **pendiente motor PostgreSQL**.
- [ ] Inicio de sesión admin, cliente, catálogo, favoritos, direcciones, pedidos, cupones, banners, reportes y auditoría — **pendiente pruebas de flujos**.

## Evidencias reproducibles

- `python scripts/migrar-sqlite-a-postgres.py --origen backups/db/dev.db..bak --solo-verificar` → aprobado, 13 tablas, sin FK rotas.
- Script auxiliar solo-lectura: coincidencia columnas 13/13 y 9 migraciones históricas aplicadas; una entrada extra sin SQL original, documentada.
- SHA-256 de los dos respaldos autorizados → idéntico; se conservan ambos y la base `prisma/test.db` intactos.
- `cd backend && npm run test:security` → **5 tests / 5 aprobados** (firmas y roles).
- `node --check` sobre JS funcional nuevo/modificado → aprobado.
- PyYAML interpretó Compose y override → aprobado.
- `grep -R localhost:3000 frontend` → sin coincidencias.
- Línea base sin Docker: proceso Node arrancó pero Prisma se detuvo por motor Windows incompatible con Linux, por lo que HTTP y flujos completos **no se pudieron validar**.

## Decisión del punto de control

- [ ] Etapa 01 lista para merge: **NO**. Requiere validación real, conteos PostgreSQL y backup/restore. La rama queda aislada para la revisión del propietario.


## Revisión adicional (12-11-2026, tras los bloqueantes reproducidos)

- [x] **Nginx real**: `/uploads/*.jpg|png|webp` y `/api/health` van al backend simulado; 3/3 pruebas HTTP pasadas y 1/1 prueba de Dockerfile.
- [x] Cabeceras de seguridad en HTML, CSS/JS, API, imágenes y 404, incluso al definir `Cache-Control` dentro de `location`.
- [x] Configuración de servidor fuera del directorio estático mediante `.dockerignore` y bloqueada también por Nginx.
- [x] `--solo-verificar` transforma todas las filas y detecta el `DATETIME` textual insertado por `add_sobre_nosotros`.
- [x] Fixture SQLite creado aplicando las nueve migraciones legacy; preflight pasa y no altera la SQLite de prueba.
- [x] `.env.example` seed por defecto `false`; 4 pruebas Node de validación de contraseña aprobadas.
- [x] Desde ZIP limpio extraído: 7 pruebas Python aprobadas, 1 integración PostgreSQL omitida; 4 pruebas Node aprobadas.
- [x] El ZIP corregido excluye `tmp_*`, `test_auth.js`, `exports/`, `backend/test_*.png|json`, datos privados y dependencias.
- [x] README explica caracteres reservados `@ / # ? :` en contraseña y publicación de 5432 **solo en desarrollo**.
- [ ] **Importar dos veces a PostgreSQL real, comprobar cero inserciones en la segunda** — test automatizado preparado, **NO ejecutado** (PostgreSQL ausente).
- [ ] **Verificar `nextval` mayor que máximo ID por tabla** — test automatizado preparado, **NO ejecutado**.
- [ ] **Ejecutar Docker Compose con imagen Nginx y backend auténticos** — **NO ejecutado**.
- [ ] **Probar persistencia y todos los flujos funcionales, backups/restore** — **NO ejecutado**.

**Estado:** NO aprobado todavía. Las pruebas enumeradas como pendientes no se cuentan como éxitos.
