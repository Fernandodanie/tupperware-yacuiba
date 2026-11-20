# TupperWare Yacuiba v2 — Versión integrada para validación

**Fecha:** 15 de noviembre de 2026 (revisión). **Estado:** paquete integrable; no equivale a certificación de funcionamiento en Docker del propietario.

## Contenido

- **Etapa 1:** separación `frontend/` + `backend/`, PostgreSQL/Prisma, Compose, migraciones, backup y restauración, seguridad JWT y scripts de admin. Las bases SQLite de origen se conservaron fuera del ZIP.
- **Etapa 2:** `data/` con dataset **100 % sintético**, generación reproducible, limpieza por reglas, validador, EDA, figuras y pruebas.
- **Etapa 3:** procesamiento de imágenes WebP, banners propios seleccionados, marcador de producto, límites y subida segura con Sharp. Sin banco de imágenes reales por producto.
- **Checkpoint A.2:** sesiones de cliente y administrador separadas; rate limit de solo fallos y bcrypt dummy para teléfonos desconocidos.
- **Etapa 4:** CSS responsive sin cambios a JS heredado, menú administrador uniforme en siete páginas, logo, mejoras en hero y reglas de diseño. Contraste visual ampliado: 669 textos evaluados, 0 fallos y 0 indeterminados en estados locales representados (ver limitaciones del reporte).
- **Etapa 5:** `ml-service/` interno FastAPI; serie sintética por defecto y adaptador DB opcional con rol restringido; panel nuevo con SVG y aviso de datos sintéticos; rutas admin protegidas, respuesta 503 si ML se apaga.

**NO incluye:** compras o ventas reales para el modelo; importación del dataset sintético en la base de producción; conexión a proveedores externos de imágenes; Chart.js (se utiliza SVG propio en el panel); verificación de Docker real de **estos cambios** por este entorno.

## Instalación desde cero — Linux/macOS

```bash
cp .env.example .env
# Editar .env con secretos aleatorios distintos y credenciales de Postgres válidas.
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 backend ml-service
# Crea un administrador real sin usar cuentas QA:
docker compose exec backend node scripts/crear-admin.js
```

Ir a `http://localhost:8080`. El frontend sirve todo por Nginx. Si falta la clave interna, crear una cadena fuerte en `ML_INTERNAL_TOKEN`. Mantener `DATA_SOURCE=csv`, `DATASET_SINTETICO=true` y `RUN_INITIAL_SEED=false` en producción.

## Instalación desde cero — PowerShell (Windows)

```powershell
Copy-Item .env.example .env
# Editar .env con secretos únicos.
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail=100 backend ml-service
docker compose exec backend node scripts/crear-admin.js
```

## Actualización desde el ZIP anterior sin perder datos

1. Hacer un respaldo **antes** de cambiar archivos: ejecutar `./scripts/backup-db.sh` en Bash o `.\scripts\backup-db.ps1` en PowerShell. Respaldar también el volumen `uploads` o ejecutar los scripts de exportación de imágenes, según README.
2. Guardar una copia privada de `.env` en un sitio seguro, **fuera de la carpeta del ZIP y sin subirla a Git**.
3. Extraer el nuevo ZIP sobre el árbol de código o en un directorio nuevo; conservar el nombre del proyecto Compose para reutilizar los volúmenes existentes. No borrar ni sobrescribir los volúmenes `pgdata` y `uploads`.
4. Restaurar el `.env` previo, añadir `ML_INTERNAL_TOKEN` y `DATASET_SINTETICO=true`.
5. Ejecutar `docker compose config --quiet`, luego `docker compose up -d --build`. Prisma ejecuta `migrate deploy` al iniciar el backend; revisar logs antes de usar el panel.
6. Comprobar cuenta admin con `docker compose exec backend node scripts/crear-admin.js` si necesita restablecerse. Los tokens antiguos dejan de servir tras la separación de sesiones; volver a iniciar sesión.
7. No utilizar `docker compose down -v` ni `docker volume rm`: **eliminan los datos**. Para detener: `docker compose down` sin `-v`.
8. El volumen `ml_models` guarda el modelo. Los datos sintéticos `data/processed` se montan `:ro` y no se copian a PostgreSQL.

## NO VERIFICADO EN DOCKER REAL (ejecutar en equipo del propietario)

| Validación | Comando | Esperado |
|---|---|---|
| Instalación lock backend | `cd backend && npm ci` | Debe terminar con código 0; el lock corregido está incluido, pero `npm ci --offline` local falla por falta de zip-stream en caché |
| Fuentes locales por build Docker | `docker compose build --no-cache frontend` | Debería descargar las dos versiones exactas desde npm y copiar 18 WOFF2; no ejecutado en este entorno |
| Sintaxis Compose | `docker compose config --quiet` | Código 0, sin errores de interpolación |
| Build y healthchecks | `docker compose up -d --build && docker compose ps` | 4 servicios sanos/activos |
| Backend | `curl http://localhost:8080/api/health` | JSON `status: ok` |
| ML interno | `docker compose exec ml-service python -c "import urllib.request;print(urllib.request.urlopen('http://localhost:8000/health').read().decode())"` | JSON `status: ok` |
| Pruebas ML en contenedor | `docker compose exec ml-service python -m pytest -q /app/tests` | Con las pruebas incluidas en la imagen, debe completarse sin fallos |
| Crear/restablecer admin | `docker compose exec backend node scripts/crear-admin.js` | Cuenta real usable, contraseña no expuesta |
| Persistencia | `docker compose down && docker compose up -d` | Pedidos, banners y modelo siguen presentes |
| Subida/banner | Iniciar sesión admin, subir PNG/JPEG/WebP y verificar `/uploads/banner/...` | Miniatura WebP y persistencia |
| ML apagado | `docker compose stop ml-service` | `/api/admin/predicciones` devuelve 503 con JWT; el resto funciona |
| Login cliente/admin | Usar ambos formularios en `http://localhost:8080` | Rechazo de roles cruzados, sessions separadas |

La validación con JWT de predicciones debe ejecutarse desde la sesión admin o con un token válido de esa cuenta, nunca publicando credenciales en reportes.

## Limitaciones de diseño

Las auditorías HTML/JS son pruebas visuales con mock y no sustituyen backend real. `tests/browser/auditar_contraste.py` calcula contraste con Chromium, gradientes, fotos propias y estados de navegación pública/admin, FAQ de ejemplo y carrusel. La última pasada completa anterior a esta entrega registró 669 textos, 0 fallos y 0 indeterminados. La repetición posterior del proceso excedió el tiempo permitido; con WOFF2 reales, datos dinámicos y despliegue Docker debe validarse nuevamente antes de producción.

## Actualización de seguridad, accesibilidad y despliegue (14 de noviembre de 2026)

La versión adjunta incluye `docker-compose.prod.yml`, `Caddyfile`, `docs/DESPLIEGUE.md`, `docs/plantilla-catalogo.csv`, el importador real idempotente y sus envoltorios Bash/PowerShell. **No se incluyen datos nuevos cargados a PostgreSQL**. Se mantienen volúmenes del proyecto `tupperware-yacuiba`. No se ejecuta el seed de demostración. El propietario declara haber levantado sin caché la versión previa (cuatro servicios, migración, login por rol, HTTP 200 de predicciones); esa declaración no valida los cambios añadidos ahora.

Para actualizar localmente desde el ZIP anterior: respaldar con `./scripts/backup-db.sh` o `.\scripts\backup-db.ps1`, conservar de manera privada `.env`, copiar el nuevo código sin borrar volúmenes ni subir los datos de demostración, agregar `CORS_ORIGIN=` y comprobar variables de entorno, luego `docker compose config --quiet && docker compose up -d --build`. En PowerShell ejecutar los dos comandos en líneas separadas. Después ejecutar los smoke tests del proyecto en ambos roles, subidas, predicciones y persistencia. Evitar `docker compose down -v`. Para HTTPS de producción, **no usar los comandos locales**: ver `docs/DESPLIEGUE.md` y Compose con dos `-f` explícitos.

### NO VERIFICADO EN DOCKER REAL — cambios nuevos (comandos exactos)

```bash
# Desde la raíz del proyecto, con .env privado configurado:
docker compose config --quiet
docker compose build --no-cache frontend backend ml-service
docker compose up -d
docker compose ps
# Fuentes autoalojadas, cabeceras y salud:
curl -I http://localhost:8080/fonts/inter-latin-400-normal.woff2
curl -I http://localhost:8080/api/health
curl -I http://localhost:8080/
# Importador: usar SOLO una carpeta con un catálogo real autorizado:
CATALOGO_ADMIN_ID=ID_REAL ./scripts/importar-catalogo.sh /ruta/catalogo.csv --simular
# Producción: SOLO tras DNS, dominio, .env y VPS preparados:
docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
curl -I https://DOMINIO_REAL/
```

En Windows PowerShell usar `Copy-Item .env.example .env`, `docker compose ...`, `curl.exe -I` y `.\scripts\importar-catalogo.ps1 -Archivo C:\catalogo\catalogo.csv -AdminId ID_REAL -Simular`. El parámetro `DOMAIN` debe contener un dominio propio real, nunca `DOMINIO_REAL` literalmente. Repetir el contraste en el entorno de producción con las fuentes instaladas; hay 82 muestras cuya geometría no pudo rasterizarse localmente.

## Revisión 15/11/2026 — datos reales opcionales y accesibilidad

- La versión ahora **sí incluye** un adaptador opcional `DATA_SOURCE=db` de
  acceso SELECT exclusivo a cuatro tablas de pedidos y catálogo. Por defecto
  continúa `DATA_SOURCE=csv` con los datos sintéticos de demostración. Esta
  sección actualiza la limitación histórica descrita al inicio de la guía.
- El modo DB no entrena si existen menos de 24 meses completos; muestra
  `historial_insuficiente` y el número de meses, sin mezclar datos reales y
  sintéticos. La demo solo se muestra si `DATASET_SINTETICO=true`.
- Script de rol restringido: `./scripts/crear-rol-lectura-ml.sh` o
  `.\\scripts\\crear-rol-lectura-ml.ps1`; crear el rol antes de activar DB.
- Configurar `ML_DATABASE_URL` **solo en `.env` privado** y comprobar
  permisos PostgreSQL, sin utilizar la credencial principal de la app.
- Se añadieron fuentes cursivas Playfair Display 400/700, latin/latin-ext,
  y se dejaron solo esos dos pesos normales de Playfair. Inter mantiene
  400/500/600/700. Todos los WOFF2 se copian únicamente durante Docker build.
- Nginx genera **una sola** cabecera Cache-Control bajo `/fonts/`. Caddy
  utiliza HSTS conservador `max-age=300` sin flags adicionales.
- El auditor mejorado abre menú público con el JS real, desplaza las pills
  del admin, representa preguntas abiertas y varias diapositivas, e inspecciona
  fondos rasterizados con recorte de contenedores. El scroll general se ejerce
  pero no se vuelve a rasterizar la cabecera fija en las capturas grandes
  para evitar comparar píxeles de coordenadas incorrectas.

**NO VERIFICADO EN DOCKER REAL EN ESTA REVISIÓN:** `docker compose build --no-cache frontend ml-service`,
`docker compose config --quiet`, creación del rol `ml_lectura`, permisos,
conexión real `ML_DATABASE_URL`, predicción DB y HSTS/HTTPS con Caddy.
Los comandos exactos están en `docs/DESPLIEGUE.md` y el reporte de revisión.


## Actualización — historial real y predicción preliminar (15/11/2026)

No requiere migraciones nuevas de Prisma ni borrar volúmenes. Conserva el
`.env` original y todos los respaldos antes de actualizar. Reemplaza el código,
reconstruye `backend`, `frontend` y `ml-service`, y vuelve a levantar sin `-v`:

```bash
docker compose config --quiet
docker compose up -d --build backend frontend ml-service
docker compose ps
```

Activa el modo real **solo después de ejecutar y verificar el rol**:

```bash
./scripts/crear-rol-lectura-ml.sh
./scripts/verificar-rol-ml.sh
```

Para PowerShell: `.\scripts\crear-rol-lectura-ml.ps1` y
`.\scripts\verificar-rol-ml.ps1`.

```dotenv
DATA_SOURCE=db
DATASET_SINTETICO=false
ML_DATABASE_URL=postgresql://ml_lectura:CAMBIAR_PASSWORD_ML@db:5432/tupperware_local?sslmode=disable
ML_DIAS_CIERRE=15
ML_ESTIMACION_PRELIMINAR=false
```

La conexión ML es de libpq/psycopg: **no** uses `?schema=public` y codifica
caracteres reservados de la contraseña. El mes se calcula en la zona
`America/La_Paz` y se consolida después de `ML_DIAS_CIERRE` días.
El endpoint nuevo `GET /api/admin/predicciones/historial` muestra siempre
ventas de la fuente efectiva y estadísticas del último mes, promedio, mejor
mes, categorías principales y meses faltantes. Con 12 a 23 meses y
`ML_ESTIMACION_PRELIMINAR=true` puede aparecer una estimación seasonal naive
sin métricas, explícitamente no validada. Las ventas de demostración CSV jamás
se representan en la misma serie que las ventas reales.

**No probado aquí:** conexión y permisos PostgreSQL reales, build Docker,
`psycopg.conninfo.conninfo_to_dict` (falta dependencia) y despliegue TLS. El
comando de integración opcional, exclusivamente en una BD `_ml_test`, está en
`docs/DESPLIEGUE.md`. La validación Docker comunicada por el propietario se
refiere a la versión anterior, no a esta actualización.


## Cierre funcional — control final (15/11/2026)

**Referencia operativa única:** [VALIDACION-FINAL.md](VALIDACION-FINAL.md). Orden: preparación desechable → build/health/fonts/headers → migraciones → sesiones/rate limit → fotos y banners → catálogo real → persistencia/backup → predicciones CSV/DB → accesibilidad → publicación opcional.

- No hay migración de esquema ni cambio de contratos/API en esta revisión. Se conserva `DATA_SOURCE=csv` por defecto, la separación de tokens de login y el historial de ventas reales en el panel.
- Los scripts para el rol `ml_lectura` ahora envían el secreto codificado solo por stdin; el SQL comprueba que exista y tenga mínimo **16 caracteres antes de modificar el rol**. Ante rechazo, `ON_ERROR_STOP` sale con código 3; la verificación muestra si el rol tiene contraseña sin mostrar su hash.
- Las tarjetas de ventas se identifican como **solo pedidos entregados**. La nota de cierre indica N días y `ML_DIAS_CIERRE` (valor predeterminado 15). El valor es texto estático por la restricción de no alterar JS; debe ajustarse manualmente si el despliegue usa otro N.
- Las 18 fuentes WOFF2 y el lock SHA-256 siguen sin alteraciones. Mantener intactos los volúmenes `pgdata`, `uploads` y `ml_models` durante la actualización.
- **NO VERIFICADO EN DOCKER REAL DE ESTA REVISIÓN:** rechazo de contraseña por `psql` con rol preexistente, carga de fuentes, regresión completa Docker, permisos PostgreSQL y recorridos del propietario. Ejecutar `VALIDACION-FINAL.md` y adjuntar las evidencias redactadas.

## Anexo de datos recibidos (17 de noviembre de 2026)

Se añadió `importaciones/excel-20261117/` con 54 productos y cuatro categorías en Bs (`BORRADOR`), un paquete ficticio anonimizado de 134 clientas para una **base de demostración exclusivamente**, y 14 imágenes recortadas del PDF sin publicación automática por falta de autorización comercial. **No se ejecutó migración/importación en PostgreSQL real.** Ver `docs/INTEGRACION-EXCEL-20261117.md`. La versión funcional y los contratos de API permanecen intactos.


## Ampliación V3 (17/11/2026)

Se incorpora catálogo de 54 productos en siete categorías sin fotos de producto, conservación y fallback de la fotografía y sección de la dueña, carga futura de imágenes individuales en volumen persistente, ML de unidades por producto/temporada, stock condicional, segmentos RFM, co-compras, PWA, WhatsApp manual, CI/OpenAPI y monitoreo del modelo. Guía técnica: [`GUIA-CATALOGO-Y-FOTOS.md`](GUIA-CATALOGO-Y-FOTOS.md). La aplicación de migraciones y pruebas PostgreSQL/Docker de esta revisión está pendiente en el entorno del propietario. No se modificaron contratos preexistentes del servicio ML.
