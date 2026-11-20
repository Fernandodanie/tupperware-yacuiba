# Despliegue TupperWare Yacuiba v2 — guía de producción

> **NO PROBADO EN DOCKER REAL EN ESTE ENTORNO.** La última versión anterior fue levantada por el propietario, según su declaración. **No equivale a una validación del endurecimiento ni de Caddy.**

## Requisitos y arquitectura

VPS Linux reciente con Docker Engine y **Compose v2.24 o superior** (el override utiliza `!reset`), mínimo orientativo 2 vCPU / 4 GB RAM / 25 GB SSD y espacio adicional para fotos y respaldos; dominio A/AAAA apuntando al VPS, puertos **80/tcp, 443/tcp y 443/udp** accesibles, copias externas cifradas. `db`, `backend`, `ml-service` y `frontend` comparten red interna. Solo **Caddy** publica 80/443. PostgreSQL **no** publica 5432. Los recursos `pgdata`, `uploads`, `ml_models`, `caddy_data` y `caddy_config` son persistentes. Revisa las políticas de datos personales aplicables antes de publicar.

## Primer arranque en VPS (Linux)

```bash
cp .env.example .env
# Edita .env con acceso restringido (chmod 600 .env):
# NODE_ENV=production, DOMAIN=tienda.ejemplo.com, secretos JWT distintos,
# contraseñas DB seguras sin @ / # ? :, token ML largo, RUN_INITIAL_SEED=false,
# CORS_ORIGIN=https://tienda.ejemplo.com, DATA_SOURCE=csv.
chmod 600 .env
docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs --tail=80 backend frontend ml-service caddy
# Crear/restablecer administrador real SIN imprimir contraseña:
docker compose -f docker-compose.yml -f docker-compose.prod.yml exec backend node scripts/crear-admin.js
```

Caddy expide automáticamente certificados cuando el DNS y los puertos públicos son correctos. **No añadas el override de desarrollo**; usa siempre `-f docker-compose.yml -f docker-compose.prod.yml`. Si tu versión Compose no comprende `!reset`, actualiza Compose antes de aplicar el despliegue (no elimines la exclusión de puerto del frontend). Comprueba `docker compose ... config` para verificar que `db`, `backend`, `ml-service` y `frontend` no tienen `ports` publicados.

Pruebas recomendadas desde otra red: `curl -I https://tu-dominio/`, `curl -I https://tu-dominio/fonts/inter-latin-400-normal.woff2`, `curl -I https://tu-dominio/api/health`, `docker compose -f docker-compose.yml -f docker-compose.prod.yml ps`, verificación de sesión admin/cliente, creación de banner de prueba y persistencia tras reinicio. Comprueba que `https://tu-dominio/` es válido sin aceptar excepciones de certificado. No expongas ni consultes cuentas reales en capturas públicas.

## Fuentes, CORS y política CSP

`frontend/Dockerfile` descarga durante la compilación `@fontsource/inter@5.2.8` y `@fontsource/playfair-display@5.2.8`; verifica en el contenedor que existan 16 archivos WOFF2 latin y latin-ext y que `/fonts/` responda 200 con cache prolongada. No se distribuyen fuentes dentro del ZIP. Si falla npm, no publiques con la expectativa de que el build ya contiene esas fuentes.

Por defecto `CORS_ORIGIN` vacío admite **solo el mismo origen**; para orígenes adicionales utiliza una lista separada por comas. El proxy debe preservar `Host` **con puerto** y `X-Forwarded-Proto` original. En producción `TRUST_PROXY=2` corresponde al trayecto Caddy → Nginx → Express. Comprueba mediante logs seguros que `req.ip` no corresponda al proxy para todos los clientes, porque los límites de registro y subida están almacenados en memoria por proceso. Para varias réplicas, migrar a Redis.

`frontend/security-headers.conf` emite `Content-Security-Policy-Report-Only`, sin bloquear recursos. Para evolucionar a **modo bloqueo**: (1) inspeccionar la consola de Chromium, (2) eliminar usos de `'unsafe-inline'` trasladando scripts/estilos inline a archivos o introduciendo hashes/nonces, (3) definir `report-uri` o endpoint `Reporting-Endpoints` válido con política de privacidad, (4) cambiar **solo entonces** a `Content-Security-Policy`, (5) probar login, catálogo, carrusel, subida y predicciones en desktop y móvil. Nunca cambiar la cabecera directamente a modo bloqueo sin probar: el sitio usa JavaScript y CSS inline heredados.

## Catálogo real (no sintético)

La base puede estar vacía: **nunca** importar `data/processed/productos.csv` como stock comercial. Crear una carpeta dedicada con `catalogo.csv` y opcionalmente `fotos/`, usando las columnas exactas de `docs/plantilla-catalogo.csv`. Las 5 filas de muestra son **ficticias**: no importarlas a producción. Ejecución interactiva en Bash o PowerShell desde una máquina que tenga acceso Docker al servidor:

```bash
CATALOGO_ADMIN_ID=ID_REAL ./scripts/importar-catalogo.sh /carpeta/catalogo.csv --simular
CATALOGO_ADMIN_ID=ID_REAL ./scripts/importar-catalogo.sh /carpeta/catalogo.csv
```

```powershell
.\scripts\importar-catalogo.ps1 -Archivo C:\catalogo\catalogo.csv -AdminId ID_REAL -Simular
.\scripts\importar-catalogo.ps1 -Archivo C:\catalogo\catalogo.csv -AdminId ID_REAL
```

El ID indicado debe pertenecer a un administrador real. Primera pasada `--simular`, siempre; no crea ni modifica registros. Importación real idempotente por (nombre, categoría), actualiza precio/stock/estado/descripción si cambiaron y genera fotos WebP/miniaturas con Sharp cuando el producto aún carece de imágenes. Los nombres originales de archivo no se almacenan como URL pública. Si ocurre un fallo de conexión a mitad de la importación, el proceso puede conservar filas anteriores; repite el CSV tras resolverlo. No se escriben contraseñas ni datos de clientes en logs del importador.

## Backups PostgreSQL y fotografías

**Antes de cualquier despliegue, cambio de secretos o migración:** copia la BD y el volumen `uploads` en un almacenamiento externo cifrado. Nunca uses `down -v` ni borres volúmenes. Para las tareas de producción establece `TW_PRODUCCION=1` (los scripts usan los dos Compose explícitos).

**Cron Linux, 02:00 diario** (editar `crontab -e` del usuario con permisos Docker; evitar exponer secretos en la entrada):

```cron
0 2 * * * cd /srv/tupperware-yacuiba && TW_PRODUCCION=1 /bin/bash ./scripts/backup-db.sh >> /var/log/tupperware-backup.log 2>&1
```

Para imágenes: `docker run --rm -v tupperware-yacuiba_uploads:/uploads:ro -v /srv/backups:/backup alpine tar czf /backup/uploads-$(date +\%Y\%m\%d).tar.gz -C /uploads .` (comprobar nombre real del volumen con `docker volume ls` y el escape `%` en cron). Agregar retención, copia fuera del VPS, alertas ante fallo y **restauración de ensayo** periódica. No subir backups a Git.

**Programador de tareas Windows (PowerShell)**. Crear una tarea en el Programador de tareas con acción `powershell.exe`, argumentos `-NoProfile -ExecutionPolicy Bypass -File "C:\tupperware\scripts\backup-db.ps1"`, inicio en `C:\tupperware`, periodicidad diaria 02:00, cuenta autorizada con Docker Desktop encendido y variable de entorno `TW_PRODUCCION=1` si se usa Compose de producción. Alternativa con creación programática (ajusta usuario y ruta):

```powershell
$accion = New-ScheduledTaskAction -Execute 'powershell.exe' -Argument '-NoProfile -ExecutionPolicy Bypass -File "C:\tupperware\scripts\backup-db.ps1"' -WorkingDirectory 'C:\tupperware'
$disparador = New-ScheduledTaskTrigger -Daily -At '02:00'
Register-ScheduledTask -TaskName 'Tupperware Backup PostgreSQL' -Action $accion -Trigger $disparador -Description 'Respaldo de PostgreSQL'  # Usa una cuenta con acceso a Docker; configurar TW_PRODUCCION si aplica
```

**Restauración**: ensayo primero en otro entorno; respaldo inmutable, verificar origen/fecha y tamaño. Detener peticiones del backend, `TW_PRODUCCION=1 ./scripts/restore-db.sh backups/archivo.dump` (requiere confirmación), comprobar registros y relaciones, reiniciar backend. Las fotografías se restauran **por separado** al volumen `uploads`, y el modelo al volumen `ml_models` si se desea conservar el entrenamiento. En PowerShell no hay script de restore automatizado; usar WSL Bash o los comandos de `pg_restore` documentados en el README, sin volcar datos personales a consola.

## Lista previa a abrir al público

- [ ] DNS y HTTPS válidos; redirección 80→443; HSTS apropiado para dominio/subdominios.
- [ ] No exponer `5432`, `3000`, `8000` ni `8080`; verificar con escaneo externo.
- [ ] Secretos JWT distintos, token ML aleatorio, contraseña postgres segura, `.env` fuera de Git y permisos restringidos; contraseñas de administradores de prueba desactivadas.
- [ ] CORS mismo origen y bloqueo comprobados, `X-Powered-By` ausente, rate limit de registro, login y subida probado por IP real.
- [ ] CSP Report-Only revisada; plan de transición documentado.
- [ ] Fuentes locales servidas sin acceso a Google Fonts; contraste AA sin fallos medibles, casos pendientes revisados manualmente.
- [ ] Catálogo/fotografías reales aprobados por el propietario; material QA y ficticio nunca publicado.
- [ ] Backups diarios automatizados y **restauración** de prueba comprobada, más backups separados de `uploads`.
- [ ] `docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet` y healthchecks saludables.
- [ ] Contraseñas rotadas, acceso SSH restringido, firewall, actualizaciones y monitoreo de errores del sitio.

**Estado:** archivos de producción preparados; despliegue real y renovaciones TLS **NO PROBADOS** desde este entorno.

## HSTS progresivo — nueva revisión (15/11/2026)

`Caddyfile` inicia con `Strict-Transport-Security: max-age=300` **sin**
`includeSubDomains` ni `preload`. No se debe subir ese plazo hasta comprobar
HTTPS, renovaciones, redirecciones y recursos mixtos en el dominio real:

1. **300 segundos**, primeras pruebas de HTTPS durante varios días.
2. **86400 segundos** (un día), tras validar enlaces, cookies, redirecciones y certificados.
3. **31536000 segundos** (un año), solo cuando el servicio sea estable y recuperable.

No agregar `includeSubDomains` o `preload` sin auditar primero todos los
subdominios, infraestructura y política de renovación. Tras editar el Caddyfile:

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --force-recreate caddy
curl -I https://TU_DOMINIO/
```

El despliegue Caddy/HTTPS de esta revisión **no se ejecutó aquí**.

## Predicciones con ventas reales — DATA_SOURCE=db

**Por defecto se conserva CSV sintético** (`DATA_SOURCE=csv`). El modo de datos
reales es optativo y solo tiene sentido cuando existan al menos **24 meses
completos** de pedidos entregados. No cargues datos del EDA sintético en la BD.

Los estados reales de `Pedido` son `NUEVO`, `EN_PROCESO`, `ENVIADO`,
`ENTREGADO` y `CANCELADO`. Solo **ENTREGADO** se considera venta concretada:
los cancelados y los pendientes no se contabilizan. Para cada ítem, la base
conserva `ItemPedido.subtotal` y el descuento del pedido en
`Pedido.descuentoAplicado` (importe absoluto, Bs). Cada ítem recibe
`descuento × subtotal_del_ítem / suma_subtotales_del_pedido`, limitado a no
producir importes negativos. El adaptador suma por mes y categoría, y rellena
con cero cada mes sin pedidos. Excluye el mes en curso y, conservadoramente,
el primer mes en que aparece un pedido, pues puede estar incompleto. Si el
pedido más antiguo es de agosto de 2026, el primer mes contable completo es
septiembre de 2026. Es una política documentada, no un dato histórico
observado sobre meses anteriores al primer pedido.

### 1. Crear rol con privilegios mínimos

Configura primero la base PostgreSQL de esta versión; haz respaldo. Luego,
en la raíz del proyecto, ejecuta (contraseña exclusiva de **al menos 16 caracteres**):

```bash
./scripts/crear-rol-lectura-ml.sh
```

En Windows PowerShell:

```powershell
.\scripts\crear-rol-lectura-ml.ps1
```

Para producción, en ambos casos define `TW_PRODUCCION=1` antes de ejecutar.
Los scripts cargan `scripts/crear-rol-lectura-ml.sql`, crean o restablecen
`ml_lectura` y muestran una tabla de privilegios **sin contraseñas**. No
copiar la contraseña al repositorio ni al historial de comandos. La conexión
deberá apuntar al servicio Docker `db:5432` (no a `localhost`).

Comprueba con SQL (dentro de la base) que solo las columnas económicas de estas cuatro tablas
tienen `SELECT`: `Pedido`, `ItemPedido`, `Producto`, `Categoria`. La consulta
SQL del adaptador está íntegra en `ml-service/app/db_adapter.py`, constante
`SQL_VENTAS`; **no selecciona `Usuario`, `Direccion` ni `LogAuditoria`**.

Para verificar los permisos desde **Bash** (Linux/macOS) sin usar citas anidadas:

```bash
./scripts/verificar-rol-ml.sh
```

Desde **PowerShell** (Windows):

```powershell
.\scripts\verificar-rol-ml.ps1
```

Los dos scripts ejecutan `scripts/verificar-rol-ml.sql` y fallan si el rol
obtiene acceso no autorizado a `Usuario`, `Direccion`, `LogAuditoria` o
columnas privadas de `Pedido` como `telefono`, `nombreCliente` y `direccion`.
Los envoltorios `.sh` y `.ps1` envían una línea `\set ml_password_b64`
por la **entrada estándar** de `psql` antes del SQL, usando base64 UTF-8;
la contraseña **no va en argv de Docker ni por `docker compose exec --env`**.
El SQL decodifica sin mostrar el secreto y permite `\getenv` solamente al
invocarlo manualmente sin preámbulo. Una guardia `char_length >= 16`
se evalúa **antes de `CREATE ROLE` y `ALTER ROLE`**. Si falta la variable,
es vacía o corta, `psql` falla con código **3** por `ON_ERROR_STOP`
y una excepción clara en español, **sin modificar el rol**. El verificador
muestra `contraseña configurada` como booleano, no como hash. La clave
base64 es reversible y solo es protección contra exposición accidental
en argumentos; no se guarda ni debe trazarse stdin.

Para la prueba formal de que el rol conserva el hash en los tres rechazos,
se necesita **otro CLÚSTER PostgreSQL desechable** y una BD que termine
`_ml_test` (roles globales al clúster). Ejecutar
`python -m pytest -v tests/test_rol_ml_scripts.py` con
`TUPPERWARE_TEST_PG_DSN` y `TUPPERWARE_TEST_PG_ISOLATED_CLUSTER=CONFIRMO_AISLADO`
configurados, además de `psql` y psycopg locales; **nunca** usar PostgreSQL de
producción para esa prueba.

**La ejecución real de estos scripts y del SQL no se verificó en este entorno.**

### 2. Activar sin mezclar bases

En `.env` privado (no versionar):

```dotenv
DATA_SOURCE=db
DATASET_SINTETICO=false
ML_DATABASE_URL=postgresql://ml_lectura:CAMBIAR_PASSWORD_ML@db:5432/tupperware_local?sslmode=disable
ML_DIAS_CIERRE=15
ML_ESTIMACION_PRELIMINAR=false
```

La variable `ML_DATABASE_URL` se entrega **solo a ml-service** en Compose;
no se usa la cuenta principal `DATABASE_URL` del backend. La contraseña de
la URL debe codificarse como URL si contiene caracteres reservados. No
publicar el servicio 8000 ni el puerto de PostgreSQL.

Reconstruir y comprobar:

```bash
docker compose up -d --build ml-service
# Debe indicar estado ok; API protegida se consulta por backend JWT ADMIN.
docker compose exec -T ml-service python -c "import urllib.request; print(urllib.request.urlopen('http://127.0.0.1:8000/health').status)"
```

### 3. Historial real, cierre y predicción

La **fecha del pedido** se convierte del `TIMESTAMP` almacenado en UTC a
`America/La_Paz` mediante `(p."creadoEn" AT TIME ZONE 'UTC') AT TIME ZONE
'America/La_Paz'`. El **día actual** también se calcula en `America/La_Paz`,
no en UTC. Así un pedido de las 21:30 en Bolivia el 31 de octubre pertenece
a octubre, aunque en UTC ya sea 1 de noviembre.

Con `ML_DIAS_CIERRE=15`, octubre pasa a ser un mes consolidado **el 15 de
noviembre**, no antes. Los pedidos `NUEVO`, `EN_PROCESO`, `ENVIADO` y
`CANCELADO` quedan fuera; únicamente cuenta `ENTREGADO` y el descuento
**en bolivianos** se prorratea según el subtotal de los ítems. El primer mes
con pedidos se excluye porque puede estar incompleto; los meses intermedios
sin pedidos se rellenan con cero. El historial puede mostrar meses en cero,
aunque aún no haya suficiente información para pronosticar.

- `GET /api/admin/predicciones/historial?agrupar_por=total|categoria` muestra
  siempre la serie de la fuente efectiva (JWT ADMIN obligatorio). Devuelve
  `fuente`, `meses_historial`, `modo`, `serie`, `resumen` y opcionalmente
  `estimacion_preliminar`. No incorpora datos personales.
- Con menos de **24 meses consolidados** de ventas reales, el servicio no
  entrena un modelo validado. El panel conserva el historial real, el último
  mes cerrado, el promedio, el mejor mes, las categorías líderes y los meses
  faltantes.
- Con `ML_ESTIMACION_PRELIMINAR=true` y **12–23 meses**, se dibuja una curva
  *seasonal naive* de 6 meses (mismo mes del año anterior), etiquetada
  como **estimación preliminar no validada**, sin métricas. Por defecto es
  `false`.
- Si `DATASET_SINTETICO=true`, cualquier demostración CSV se etiqueta
  **Datos sintéticos de demostración** y va en **un gráfico independiente**.
  Nunca se mezclan predicciones sintéticas con el historial real.
- CSV continúa como fuente predeterminada; no se insertan CSV sintéticos en
  PostgreSQL real.

**Prueba de integración opcional — solo en un CLUSTER PostgreSQL desechable y separado del negocio, con BD nueva terminada
`_ml_test`**, con PostgreSQL, `psql` y psycopg:

```bash
# Linux/macOS. NUNCA uses un DSN de producción.
export TUPPERWARE_TEST_PG_DSN='postgresql://USUARIO_TEST:CONTRASENA@127.0.0.1:5432/tupperware_ml_test'
export TUPPERWARE_TEST_PG_ISOLATED_CLUSTER=CONFIRMO_AISLADO
PYTHONPATH=ml-service python -m pytest -v tests/integracion/test_ml_postgres.py
```

```powershell
# PowerShell. NUNCA uses un DSN de producción.
$env:TUPPERWARE_TEST_PG_DSN = 'postgresql://USUARIO_TEST:CONTRASENA@127.0.0.1:5432/tupperware_ml_test'
$env:TUPPERWARE_TEST_PG_ISOLATED_CLUSTER = 'CONFIRMO_AISLADO'
$env:PYTHONPATH = 'ml-service'
python -m pytest -v tests/integracion/test_ml_postgres.py
Remove-Item Env:TUPPERWARE_TEST_PG_DSN
Remove-Item Env:TUPPERWARE_TEST_PG_ISOLATED_CLUSTER
```

La contraseña del ejemplo debe ser reemplazada localmente y codificada como
URL cuando tenga caracteres reservados (`@` → `%40`, por ejemplo). Evita
introducir un DSN real directamente en un comando que quede en el historial;
mejor asígnalo mediante un archivo seguro o una variable protegida.

IMPORTANTE: `ml_lectura` es un ROL GLOBAL AL CLUSTER PostgreSQL. Esta prueba
puede cambiar su contraseña. **No la ejecutes nunca en el mismo CLUSTER que
producción**. Exige `TUPPERWARE_TEST_PG_ISOLATED_CLUSTER=CONFIRMO_AISLADO`.

La prueba crea el rol, genera solo pedidos de ejemplo en una base desechable,
compara la suma contra una segunda consulta SQL, verifica accesos denegados
y evalúa historiales de 0, 10 y 25 meses. **NO EJECUTADA** aquí porque no
hay PostgreSQL/psql ni acceso de red a paquetes psycopg.

**Privacidad reforzada:** el script otorga SELECT por columna, no sobre
la tabla completa `Pedido`, que también contiene teléfono y dirección.
Si un rol preexistente puede leer esas columnas, el SQL aborta con error.

La dependencia `tzdata==2026.6` está fijada para garantizar que `zoneinfo`
encuentre `America/La_Paz` incluso en imágenes Linux mínimas sin base de husos
horarios del sistema. Su instalación por Docker está pendiente de validación.


## Guía definitiva de aceptación

Seguir [VALIDACION-FINAL.md](VALIDACION-FINAL.md) paso a paso en Windows
PowerShell o Bash. La plantilla final PASS/FAIL/NO EJECUTADO registra
evidencias sin secretos. No usar `docker compose down -v` en la instalación
real del negocio. Los últimos scripts del rol no se ejecutaron aquí en psql
real ni en Docker.
