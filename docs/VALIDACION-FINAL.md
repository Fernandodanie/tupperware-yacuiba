# Validación final de TupperWare Yacuiba v2 — hoja de trabajo del propietario

**Fecha de preparación:** 15 de noviembre de 2026. **Revisión de seguridad de la guía:** 17 de noviembre de 2026 (Paso 0 y ensayo de rol). **Este documento es una guía de ejecución, NO prueba de que las verificaciones se hayan realizado.** Ejecutar en Windows con PowerShell primero; la alternativa Bash está al final. Guardar únicamente **resultados redactados, capturas y hashes**, nunca contraseñas, tokens, archivos `.env`, bases o datos personales.

## Reglas críticas antes de comenzar

1. Confirmar qué instalación se está validando. **El Compose del proyecto incluye `name: tupperware-yacuiba` y dos carpetas distintas podrían compartir los MISMOS volúmenes en un mismo Docker Desktop.** Usar `COMPOSE_PROJECT_NAME` único de prueba para un ensayo desechable; conservarlo durante los pasos 1–9. **`docker compose down -v` BORRA IRREVERSIBLEMENTE los volúmenes de esa instalación**: PostgreSQL, uploads y modelos ML. Ejecutarlo **solo sobre una instalación desechable nueva**, después de verificar el nombre de proyecto de Compose y de realizar copias comprobadas; **nunca sobre el negocio actual**. Para actualizar un proyecto con datos, **no** cambiar a un nombre de proyecto aleatorio (perderías la asociación de sus volúmenes): usar su nombre habitual y solo `docker compose down` (sin `-v`) o reconstruir servicios.
2. Utilizar un `.env` propio, **distinto en cada entorno**. No publicar rutas o datos sensibles; los archivos de ejemplo no contienen secretos utilizables. Configurar `POSTGRES_PASSWORD`, `JWT_SECRET`, `CLIENTE_JWT_SECRET`, `ML_INTERNAL_TOKEN` y `RUN_INITIAL_SEED=false`; `DATA_SOURCE=csv` por defecto. No usar `docker-compose.prod.yml` hasta el paso 10.
3. Crear `evidencias-validacion/` **fuera del ZIP y fuera de Git**; los logs de backend o JSON de peticiones pueden incluir teléfonos, cabeceras y tokens: guardar solo versiones censuradas. Completar el reporte al final.
4. Registrar versión de Windows, Docker Desktop, Compose, hora, commit/archivo ZIP y SHA-256 del lock. El lock **esperado para este entregable** es `61a9fe564d0a1fcf14faf529fd1ee730f16b04ae0bc3b11fd76e472fe1ed4ef5` (SHA-256 de `backend/package-lock.json`). Si difiere, detenerse antes del build y comprobar la extracción.

---

# I. Windows — PowerShell (ejecutar desde la raíz del proyecto)

## 0. Comprobación de instalaciones anteriores y puertos

**Antes del Paso 1 y antes de crear un proyecto de prueba**, comprobar si ya hay una instalación en Docker. `docker compose ls` muestra los nombres activos. Detener **solo la instalación identificada y autorizada** (en la carpeta y con el Compose de esa instalación), **SIN -v**: conserva PostgreSQL, imágenes y modelos. Si no conoces qué instalación ocupa los puertos, **no borres volúmenes** ni detengas proyectos al azar. `down -v` solo con autorización expresa del propietario para datos exclusivamente de prueba y respaldo verificado.

```powershell
docker compose ls
$nombreAnterior = Read-Host 'Nombre EXACTO del proyecto Compose previo a detener (Enter = ninguno)'
if ($nombreAnterior) {
  # Ejecutar desde la carpeta del compose ANTERIOR, o con su -f explícito.
  docker compose -p $nombreAnterior down  # SIN -v
  if ($LASTEXITCODE -ne 0) { throw 'No se pudo detener la instalación anterior' }
}
$escuchando = @(Get-NetTCPConnection -LocalPort 8080,5432 -State Listen -ErrorAction SilentlyContinue)
if ($escuchando.Count -gt 0) {
  $escuchando | Select-Object LocalAddress,LocalPort,OwningProcess | Format-Table
  throw 'Los puertos 8080 o 5432 están ocupados: identificar el proceso antes de continuar.'
}
Write-Host 'Puertos 8080 y 5432 libres; continuar al Paso 1.'
```

**Esperado:** proyectos previos revisados, la instalación autorizada detenida sin eliminar volúmenes y **sin procesos escuchando** en 8080/5432. Si el puerto 5432 se mantiene ocupado por PostgreSQL local, resolverlo de forma explícita antes de levantar el override de desarrollo. **Evidencia:** `00-compose-ls.txt`, `00-puertos.txt` (guardar un inventario sin secretos) y nombre del proyecto detenido, o `NO APLICA`.

## 1. Preparación limpia **solo de pruebas**

```powershell
Get-Location
docker --version
docker compose version
# Sólo ensayo desechable: aislar nombre de proyecto para no compartir volúmenes
# con el negocio que quizá use el mismo Docker Desktop.
$env:COMPOSE_PROJECT_NAME = "tw-validacion-$(Get-Date -Format 'yyyyMMddHHmmss')"
Write-Host "Proyecto de ENSAYO: $env:COMPOSE_PROJECT_NAME"
docker compose ls
(Get-FileHash .\backend\package-lock.json -Algorithm SHA256).Hash.ToLower()
New-Item -ItemType Directory -Force -Path .\evidencias-validacion | Out-Null
if (Test-Path .env) { throw 'Ya existe .env: NO sobreescribir; usar una copia aislada para el ensayo' }
Copy-Item .env.example .env
notepad .env
# ¡DESTRUCTIVO! SOLO en una instalación DESECHABLE y con copias completas comprobadas:
docker compose config --services
docker compose down -v
# Si hay datos que conservar: NO ejecutar la línea anterior.
```

**Esperado:** proyecto Compose con nombre **distinto del negocio**, hash indicado, servicios `db`, `backend`, `frontend`, `ml-service`, `.env` ajustado con secretos únicos, volúmenes eliminados **solo del ensayo aislado**. **Evidencia:** `01-versiones.txt`, `01-hash.txt`, lista de servicios; no fotografiar `.env`. Si se valida la actualización del negocio real, registrar `NO EJECUTADO (protección de datos)` para `down -v`.

## 2. Build, salud, fuentes y cabeceras

```powershell
docker compose config --quiet
docker compose build --no-cache
docker compose up -d
docker compose ps
curl.exe -i http://localhost:8080/api/health
curl.exe -sI http://localhost:8080/
curl.exe -sI http://localhost:8080/fonts/inter-latin-400-normal.woff2
curl.exe -sI http://localhost:8080/fonts/playfair-display-latin-600-normal.woff2
curl.exe -sI http://localhost:8080/fonts/playfair-display-latin-700-italic.woff2
docker compose exec -T frontend sh -c 'find /usr/share/nginx/html/fonts -type f -name "*.woff2" | wc -l'
```

**Esperado:** los cuatro contenedores `healthy`; `/api/health` responde JSON `status: ok`; las tres fuentes HTTP 200, tipo WOFF2 y caché larga (`Cache-Control` sin duplicación); recuento **18** archivos WOFF2. En la cabecera de `/` comprobar `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, **`Content-Security-Policy-Report-Only`**, sin `X-Powered-By`. Verificar también cabeceras de `/api/health` y de una imagen real `/uploads/...` si existe. **Evidencia:** `02-compose-ps.txt`, `02-health.txt`, `02-cabeceras.txt`, `02-fonts.txt`. No incluir valores sensibles.

## 3. Esquema y migraciones (solo lectura)

```powershell
docker compose exec -T backend sh -lc 'npx prisma migrate status'
docker compose exec -T backend sh -lc 'npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --exit-code'
```

**Esperado:** migraciones aplicadas, diferencia vacía y código de salida **0**; código **2** de `migrate diff` significa diferencias. No ejecutar `migrate reset` ni `db push` en negocio real. **Evidencia:** `03-migraciones.txt`, `03-diff.txt` y código de salida (`$LASTEXITCODE`).

## 4. Primer administrador, sesiones separadas y rate limit

```powershell
# En un entorno nuevo: el asistente pregunta por teléfono y clave de 12+ caracteres.
docker compose exec backend node scripts/crear-admin.js
# Inspeccionar roles desde los formularios reales (sin imprimir contraseñas).
Start-Process 'http://localhost:8080/login.html'
Start-Process 'http://localhost:8080/cliente-login.html'
# Prueba automatizada del límite; NÚMERO FICTICIO que no corresponda a nadie:
$telefonoFalso='0000000000'
$endpoint='http://localhost:8080/api/auth/cliente/login'
1..11 | ForEach-Object {
  $i = $_  # Guardar número antes del try: en catch, $_ representa el error.
  $body=@{telefono=$telefonoFalso;password='IntentoNoValido123'} | ConvertTo-Json
  try { $r=Invoke-WebRequest -Uri $endpoint -Method Post -ContentType 'application/json' -Body $body -UseBasicParsing; "$($i): $($r.StatusCode)" }
  catch { "$($i): $([int]$_.Exception.Response.StatusCode)" }
}
```

**Esperado:** login de ADMIN **solo** en `/api/auth/admin/login`, CLIENTE **solo** en `/api/auth/cliente/login`. Cruces de roles: **401 genérico** sin token. En DevTools/Application/Storage: `admin_token`/`admin_rol` independientes de `token`/`rol`; los dos logouts son independientes. El repetidor devuelve **429** al exceder 10 fallos en 15 minutos por IP y teléfono. Hacer una prueba adicional manual de acceso administrativo con token de cliente: debe ser denegado. **Evidencia:** `04-sesiones.png` (sin tokens), `04-bloqueo.txt`, `04-cruces.txt` (sin credenciales). Si la combinación IP/teléfono está previamente bloqueada, usar otra combinación ficticia o esperar a que expire; no usar el teléfono de un cliente real para provocar 429.

## 5. Imágenes y banners: archivos, rechazo y seed repetido

```powershell
Start-Process 'http://localhost:8080/admin/productos.html'
Start-Process 'http://localhost:8080/admin/dashboard.html'
# Crear un archivo de texto con apariencia JPG para el rechazo (no subirlo al negocio real).
'no soy una imagen' | Set-Content -Encoding ascii .\evidencias-validacion\falso.jpg
# Seed SOLO en desarrollo, con el ADMIN ya creado:
$env:SEED_IMAGES_ADMIN_PHONE = Read-Host 'Teléfono del administrador existente'
docker compose exec -e SEED_IMAGES_ADMIN_PHONE backend node scripts/cargar-imagenes-seed.js
docker compose exec -e SEED_IMAGES_ADMIN_PHONE backend node scripts/cargar-imagenes-seed.js
Remove-Item Env:SEED_IMAGES_ADMIN_PHONE
```

**Esperado:** al subir JPEG/PNG/WebP reales, archivos WebP de tamaño y miniatura permitidos; `falso.jpg` rechazado con mensaje claro; al sustituir/eliminar imágenes de prueba, los archivos del volumen de uploads dejan de servirse (**404**) si no están referenciados. El seed de banners se ejecuta dos veces **sin duplicar registros**, conserva `/uploads/banner/` en singular; **no ejecutar el seed si `NODE_ENV=production`**. Comprobar imágenes y archivos bajo `/app/uploads` con `docker compose exec backend sh -lc 'find /app/uploads -type f | wc -l'`. **Evidencia:** `05-imagenes.png`, `05-rechazo.png`, `05-seed1.txt`, `05-seed2.txt`, una lista de rutas sin datos privados. No borrar imágenes del negocio para ensayar eliminación: usar fotos de prueba.

## 6. Importación de catálogo REAL autorizado

```powershell
# Crear un catálogo nuevo SOLO con productos confirmados por el propietario:
Copy-Item .\docs\plantilla-catalogo.csv .\evidencias-validacion\formato-referencia.csv
# NO importar la plantilla ficticia. Para el CSV verdadero (y carpeta fotos/ opcional):
.\scripts\importar-catalogo.ps1 -Archivo 'C:\catalogo-real\catalogo.csv' -Simular
# Solo si la simulación no tiene errores y las fotos/precios han sido aprobados:
.\scripts\importar-catalogo.ps1 -Archivo 'C:\catalogo-real\catalogo.csv' -AdminId 'ID_ADMIN_REAL'
```

**Esperado:** `--simular` no escribe y valida filas; la carga real crea categorías faltantes, productos, fotos normalizadas y existencias; repetir la carga no duplica la pareja nombre+categoría. En `/admin/productos.html` revisar nombres, precios en Bs, stock, estado, fotos y ausencia de registros ficticios. **Evidencia:** `06-simular.txt`, `06-importar.txt` (conteos, sin datos personales), `06-panel.png`. Si el catálogo real aún no fue entregado, **NO EJECUTADO**, sin reemplazarlo por datos sintéticos.

## 7. Persistencia, backup/restauración y fotos

```powershell
.\scripts\backup-db.ps1
# Guardar por separado la carpeta de imágenes del volumen en un respaldo privado:
$cid=(docker compose ps -q backend)
New-Item -ItemType Directory -Force -Path .\backups | Out-Null
docker cp "${cid}:/app/uploads" .\backups\uploads-copia
docker compose down             # IMPORTANTE: sin -v
docker compose up -d
docker compose ps
# RESTAURACIÓN DE PRUEBA DESTRUCTIVA: solo sobre BD desechable validada,
# nunca sobre el volumen real de producción ni sin respaldo probado.
.\scripts\restore-db.ps1 -Backup '.\backups\NOMBRE-DEL-DUMP.dump'
```

**Esperado:** tras `down`/`up`, siguen productos, pedidos, banners, uploads y volumen de modelos; backup `.dump` privado, no vacío; `restore-db.ps1` exige escribir `RESTAURAR`. Verificar un ensayo de restauración **solo en entorno desechable**. Para restaurar uploads, recuperar la copia al volumen de la instalación de prueba usando `docker cp` en sentido inverso y verificar permisos. **Evidencia:** `07-backup-metadatos.txt` (tamaño/hash, no archivo), `07-before-after.png`, `07-restauracion.txt`. Si no hay entorno aislado, marcar restauración **NO EJECUTADO**.

## 8. ML sintético CSV y después historial PostgreSQL real

```powershell
# Por defecto .env: DATA_SOURCE=csv, DATASET_SINTETICO=true
docker compose exec -T ml-service python -c 'import urllib.request;print(urllib.request.urlopen("http://127.0.0.1:8000/health").read().decode())'
Start-Process 'http://localhost:8080/admin/predicciones.html'
# Solo tras confirmar que el clúster es el correcto; el script solicita la clave en privado:
.\scripts\crear-rol-lectura-ml.ps1
.\scripts\verificar-rol-ml.ps1
# Editar .env PRIVADO: DATA_SOURCE=db; ML_DATABASE_URL con ml_lectura, sslmode=disable;
# DATASET_SINTETICO=false para no presentar demo en este entorno.
notepad .env
docker compose up -d --force-recreate ml-service
Start-Process 'http://localhost:8080/admin/predicciones.html'
# Para comprobar 12–23 meses, habilitar temporalmente ML_ESTIMACION_PRELIMINAR=true
# y recrear ml-service; devolverlo a false tras la revisión.
```

**Esperado:** modo CSV rotulado **Datos sintéticos de demostración**. Rol `ml_lectura`: `contraseña configurada = t`; SELECT solo en las columnas autorizadas de `Pedido`, `ItemPedido`, `Producto` y `Categoria`; sin acceso a `Usuario`, `Direccion`, `LogAuditoria` ni `Pedido.telefono`. En DB con 0/10 meses, historial real sin pronóstico validado y aviso del número faltante; con 12–23 meses, preliminar opcional y sin métricas; con 24+ meses, predicción validada junto a historial real. Los escenarios 10 y 25 meses **no deben inventarse en producción**: realizarlos únicamente con datos controlados en el clúster desechable de pruebas. Las tarjetas dicen **solo pedidos entregados**, y el cierre se define por `ML_DIAS_CIERRE` (15 por defecto). **Evidencia:** `08-rol.txt` (no hash), `08-csv.png`, `08-historial-db.png`, `08-preliminar.png` (si aplica). **Prueba SQL aislada:** instalar psycopg y psql y correr `tests/test_rol_ml_scripts.py` y `tests/integracion/test_ml_postgres.py` con `TUPPERWARE_TEST_PG_DSN` terminado en `_ml_test` y `TUPPERWARE_TEST_PG_ISOLATED_CLUSTER=CONFIRMO_AISLADO`; nunca usar el clúster del negocio. **Si la BD `_ml_test` está recién creada y vacía**, `tests/test_rol_ml_scripts.py` comprueba primero las tablas `Pedido`, `ItemPedido`, `Producto`, `Categoria`, `Usuario`, `Direccion` y `LogAuditoria`; si faltan, registra **SKIPPED con el listado de tablas faltantes**, sin crear ni modificar el rol. Para ejecutar el ensayo realmente, aplica *antes* la migración inicial de Prisma: `backend/prisma/migrations/20261112000000_postgres_initial/migration.sql` **solo a esa BD aislada**, y vuelve a lanzar pytest. No ejecutar la migración en el negocio para preparar este test.

## 9. Accesibilidad y recorrido desde móvil real

```powershell
python -m pip install playwright
python -m playwright install chromium
python .\tests\browser\auditar_contraste.py
python .\tests\browser\auditar_responsive.py
```

**Esperado:** reporte `docs/reportes/auditoria-contraste.json` con cero fallos/indeterminados o lista de motivos, y `docs/reportes/auditoria-responsive.json` con 85 combinaciones sin scroll horizontal, targets pequeños ni errores JS. El auditor renderiza con Chromium y mocks, **no reemplaza** la prueba Docker en un navegador real. Desde un teléfono en la misma red abrir `http://IP-DE-LA-PC:8080` (solo redes seguras) y recorrer inicio/hero/banner/menú, catálogo/filtros, producto, registro/login, perfil/direcciones, favoritos, pedidos y las siete secciones admin, incluida Predicciones. Comprobar recorte 16:9, fuentes, contraste en imágenes, teclado/touch, scroll interno y ausencia de zoom al enfocar inputs. **Evidencia:** `09-contraste.json`, `09-responsive.json`, capturas `09-movil-*`, modelo/tamaño de pantalla.

## 10. Producción (solo si se va a publicar)

**Este paso no pertenece al ensayo desechable:** abrir otra terminal, confirmar nombre de proyecto real y la configuración del VPS; no reutilizar `COMPOSE_PROJECT_NAME=tw-validacion-...`.

```powershell
# No usar hasta configurar VPS, DNS, DOMAIN, secretos, HTTPS y respaldos.
Remove-Item Env:COMPOSE_PROJECT_NAME -ErrorAction SilentlyContinue
docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
curl.exe -sI https://DOMINIO-REAL/
```

**Esperado:** Caddy emite certificado válido, redirige HTTP a HTTPS, HSTS inicial `max-age=300` **sin `includeSubDomains` ni `preload`**, PostgreSQL y ML sin puertos publicados, secretos distintos, seed deshabilitado, backups diarios y prueba de restauración. Tras varios días sin incidentes subir HSTS a `86400` y posteriormente a `31536000`, verificando usuarios, dominio y redirecciones entre etapas. **Evidencia:** `10-prod-compose.txt`, `10-https-cabeceras.txt`, `10-backup-calendario.txt`; nunca subir certificados ni secretos. Ver detalles en `docs/DESPLIEGUE.md`.

---

# II. Linux — Bash (comandos equivalentes)

Todas las advertencias y evidencias de los pasos Windows **aplican también en Linux**. Ejecutar desde la raíz del proyecto. **Conservar `COMPOSE_PROJECT_NAME` del ensayo durante todos los comandos**. Para publicar de verdad usar el proyecto real y verificar el nombre antes de ejecutar Compose; no ejecutar operaciones destructivas en la instalación del negocio.

## 0. Comprobación de instalaciones anteriores y puertos

Ejecutar este Paso 0 **antes del Paso 1**. Revisar proyectos existentes, detener solo el autorizado **SIN -v** y comprobar puertos libres. Si el proyecto anterior usa otro Compose, ejecutar el comando desde su carpeta o indicar su archivo con `-f`. No intervenir sobre instalaciones desconocidas.

```bash
docker compose ls
read -r -p 'Nombre EXACTO del proyecto Compose previo a detener (Enter = ninguno): ' nombre_anterior
if [[ -n "$nombre_anterior" ]]; then
  docker compose -p "$nombre_anterior" down  # SIN -v: preserva volúmenes
fi
if ss -ltn | grep -E '(:8080|:5432)[[:space:]]'; then
  echo 'ERROR: puertos 8080 o 5432 ocupados. Identificar proceso antes de continuar.' >&2
  exit 1
fi
echo 'Puertos 8080 y 5432 libres; continuar al Paso 1.'
```

**Esperado:** ninguna instalación conflictiva activa ni oyentes en 8080/5432. Guardar `00-compose-ls.txt` y `00-puertos.txt` (salida de `ss -ltn`) sin secretos. **No ejecutar `down -v`** salvo autorización expresa del propietario para una instalación desechable de prueba.

| Paso | Comandos Bash |
|---|---|
| 1 | `export COMPOSE_PROJECT_NAME="tw-validacion-$(date -u +%Y%m%d%H%M%S)"; docker compose ls; docker --version; docker compose version; sha256sum backend/package-lock.json; test ! -f .env || { echo "Ya existe .env: no sobreescribir"; exit 1; }; cp .env.example .env; ${EDITOR:-nano} .env; docker compose config --services` — **solo en instalación desechable aislada:** `docker compose down -v` |
| 2 | `docker compose config --quiet && docker compose build --no-cache && docker compose up -d && docker compose ps`; `curl -i http://localhost:8080/api/health`; `curl -sI http://localhost:8080/`; `curl -sI http://localhost:8080/fonts/playfair-display-latin-600-normal.woff2`; `docker compose exec -T frontend sh -c 'find /usr/share/nginx/html/fonts -type f -name "*.woff2" \| wc -l'` (la tubería se ejecuta **dentro del contenedor**) |
| 3 | `docker compose exec -T backend sh -lc 'npx prisma migrate status'`; `docker compose exec -T backend sh -lc 'npx prisma migrate diff --from-url "$DATABASE_URL" --to-schema-datamodel prisma/schema.prisma --exit-code'` |
| 4 | `docker compose exec backend node scripts/crear-admin.js`; abrir `/login.html` y `/cliente-login.html`; para 429 ver script debajo |
| 5 | `export SEED_IMAGES_ADMIN_PHONE=NUMERO_ADMIN; docker compose exec -e SEED_IMAGES_ADMIN_PHONE backend node scripts/cargar-imagenes-seed.js; docker compose exec -e SEED_IMAGES_ADMIN_PHONE backend node scripts/cargar-imagenes-seed.js; unset SEED_IMAGES_ADMIN_PHONE` — solo desarrollo. Verificar upload/archivo falso/elim. en navegador |
| 6 | `./scripts/importar-catalogo.sh /ruta/catalogo-real.csv --simular`; tras aprobación: `CATALOGO_ADMIN_ID=ID_REAL ./scripts/importar-catalogo.sh /ruta/catalogo-real.csv` — nunca usar la plantilla ficticia |
| 7 | `./scripts/backup-db.sh`; `mkdir -p backups; docker cp "$(docker compose ps -q backend):/app/uploads" backups/uploads-copia`; `docker compose down && docker compose up -d`; `./scripts/restore-db.sh backups/archivo-real.dump` **solo en entorno desechable** |
| 8 | `docker compose exec -T ml-service python -c 'import urllib.request;print(urllib.request.urlopen("http://127.0.0.1:8000/health").read().decode())'`; `./scripts/crear-rol-lectura-ml.sh`; `./scripts/verificar-rol-ml.sh`; editar `.env` con `DATA_SOURCE=db`; `docker compose up -d --force-recreate ml-service`; comprobar `/admin/predicciones.html` |
| 9 | `python -m pip install playwright && python -m playwright install chromium`; `python tests/browser/auditar_contraste.py`; `python tests/browser/auditar_responsive.py`; prueba física desde red local |
| 10 | `unset COMPOSE_PROJECT_NAME; docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet`; `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build`; `curl -sI https://DOMINIO-REAL/` — solo VPS preparado |

Comando Bash de comprobación de las fuentes (debe devolver **18**, en una terminal del ensayo):

```bash
docker compose exec -T frontend sh -c 'find /usr/share/nginx/html/fonts -type f -name "*.woff2" | wc -l'
```

Prueba de 429 con número de prueba inexistente y contraseña falsa (no usar número real):

```bash
for i in $(seq 1 11); do
  curl -s -o /dev/null -w "$i %{http_code}\n" -X POST http://localhost:8080/api/auth/cliente/login \
    -H 'Content-Type: application/json' \
    --data '{"telefono":"0000000000","password":"IntentoNoValido123"}'
done
```

**Esperado:** fallos genéricos y luego 429, sin sesiones emitidas. Guardar únicamente códigos HTTP.

Pruebas de rol en clúster **separado** de producción, con rol de pruebas y permiso de administrador; nunca sobre un clúster de datos reales:

```bash
# Usar exclusivamente un DSN de BD nueva *_ml_test en otro clúster de PostgreSQL.
export TUPPERWARE_TEST_PG_DSN='postgresql://ADMIN_DE_PRUEBA:CLAVE@HOST_AISLADO:5432/tupperware_ml_test'
export TUPPERWARE_TEST_PG_ISOLATED_CLUSTER=CONFIRMO_AISLADO
python -m pytest -v tests/test_rol_ml_scripts.py tests/integracion/test_ml_postgres.py
unset TUPPERWARE_TEST_PG_DSN TUPPERWARE_TEST_PG_ISOLATED_CLUSTER
```

**Nota:** en producción NO se debe activar `TUPPERWARE_TEST_PG_*`; esa prueba crea/modifica el rol global de PostgreSQL de un clúster **aislado**. Si la BD de prueba está vacía, el test del rol se **omite con causa explícita**: primero aplicar la migración inicial Prisma en la BD `_ml_test` aislada. Comando de referencia, **solo después de configurar las variables `PGHOST`, `PGPORT`, `PGDATABASE`, `PGUSER`, `PGPASSWORD` del clúster desechable**: `psql -X -v ON_ERROR_STOP=1 -f backend/prisma/migrations/20261112000000_postgres_initial/migration.sql`; en PowerShell el mismo comando `psql -X -v ON_ERROR_STOP=1 -f .\backend\prisma\migrations\20261112000000_postgres_initial\migration.sql`. Antes, verificar con `psql -X -Atc 'SELECT current_database()'` que está en `_ml_test`. No adjuntar contraseñas ni URL con secreto a la evidencia. La contraseña de ejemplo del comando anterior NO es válida: sustituir de forma privada y no almacenar en historial de shell.

---

# III. Plantilla de resultado para devolver al revisor

**Identificación:** versión ZIP/hash: ____ · fecha y zona horaria: ____ · SO/Compose: ____ · entorno: [ ] desechable [ ] negocio [ ] VPS · persona que ejecutó: ____.

| Paso | PASS / FAIL / NO EJECUTADO | Comando o flujo probado | Resultado esperado / observado | Archivo(s) de evidencia | Error exacto censurado |
|---|---|---|---|---|---|
| 0. Instalaciones previas y puertos | | | | | |
| 1. Preparación | | | | | |
| 2. Build, 4 servicios, fuentes y seguridad | | | | | |
| 3. Prisma migrate status y diff | | | | | |
| 4. Admin/cliente/429 | | | | | |
| 5. Imágenes/seed dos veces | | | | | |
| 6. Catálogo autorizado | | | | | |
| 7. Persistencia/backup/restore/uploads | | | | | |
| 8. CSV, rol, DB, historial y preliminar | | | | | |
| 9. Accesibilidad/móvil físico | | | | | |
| 10. Producción (condicional) | | | | | |

**Índice de evidencia:** `00-...` ____; `01-...` ____; `02-...` ____; ... `10-...` ____. Adjuntar capturas recortadas, JSON de auditoría sin datos privados, códigos HTTP, cabeceras y tamaños/hashes. Indicar claramente cada **NO EJECUTADO** y por qué. No incluir contraseñas, JWT, datos de clientes, `.env`, `.dump`, `.db`, `.bak`, imágenes privadas, ni registros personales.

**Incidencias y reproducción:** paso ____ · comando (sin credenciales) ____ · error exacto redactado ____ · hora ____ · ¿reproducible? ____ · acciones realizadas ____.

**Decisión del revisor:** [ ] aprobado [ ] aprobado con observaciones [ ] bloqueado · pendientes ____ · siguiente responsable ____.
