# REPORTE · Punto de control A — Login y Parte B de imágenes

**Fecha:** 13-11-2026. **Resultado:** implementación lista para revisión, **NO aprobada como despliegue real**. Se entrega un ZIP completo del trabajo acumulado. El Punto B y la Etapa 5 **no** se iniciaron.

## 1. Resumen (máximo 5 líneas)

- Se instrumentó una ruta verificada de recuperación del acceso de administrador sin suponer credenciales QA.
- Se implementaron validación de imágenes por contenido, Sharp/WebP/sRGB, subida, miniaturas, borrado y seed manual de imágenes.
- Se inventariaron 21 banners propios: 6 imágenes seleccionadas, 12 WebP producidos, serie 7 excluida por marcas ajenas.
- Se integraron el dataset sintético aprobado de la Etapa 2 y la herramienta aprobada de la Etapa 3 Parte A.
- Las pruebas sin PostgreSQL pasaron; Docker, login real y persistencia siguen **sin evidencia de ejecución** por este agente.

## 2. Archivos nuevos / modificados / conservados

**Nuevos:** `backend/src/services/imagen-archivo.js`, `backend/src/modules/auth/admin-bootstrap.js`, `backend/scripts/crear-admin.js`, `backend/scripts/cargar-imagenes-seed.js`, `scripts/crear-admin.sh`, `scripts/crear-admin.ps1`, `scripts/consolidar_fuentes.py`, `requirements-imagenes.txt`, `backend/tests/control-a.node.test.js`, `backend/seed-images/{banner,productos}/`, `frontend/images/placeholder-producto.webp`, `docs/BANNERS-PROPIOS.md`, inventario y fuentes propias, este reporte y checklist.

**Modificados:** `frontend/login.html` (error `error`, comprobación ADMIN, sin `trim` de password), seis `frontend/admin/*.html` (verificación de token por `/api/auth/sesion`), `backend/src/modules/auth/auth.routes.js` y `auth.service.js`, `backend/src/config/multer.js`, módulos productos/banner/sobre-nosotros, `backend/Dockerfile`, `frontend/Dockerfile`, `backend/package.json` y lock, `scripts/procesar_imagenes.py` (fuente propia), README y seguimiento.

**Conservados:** Docker/Prisma/esquema de la Etapa 1, toda `data/` y reportes Etapa 2, procesador y pruebas de la Parte A. No se han incluido imágenes QA, bases privadas ni credenciales. Los 21 originales están en el ZIP recibido del propietario; esta entrega conserva únicamente las seis ediciones seleccionadas para reproducir el procesamiento.

## 3. Cómo probar y resultado observado

| Comando / método | Ejecutado | Resultado |
|---|---|---|
| `NODE_PATH=/mnt/data/tupperware-control-A/deps:/opt/nvm/versions/node/v22.16.0/lib/node_modules node --test backend/tests/control-a.node.test.js backend/tests/seguridad-tokens.node.test.js` | **Sí**, módulos archivados y Sharp instalado localmente | **14/14 aprobadas**, HTTP con almacén simulado y pruebas de imagen |
| `python -m pytest -q data/tests/test_pipeline.py tests/test_procesar_imagenes.py` | **Sí**, paquetes Python locales | **50/50 aprobadas** |
| `python scripts/procesar_imagenes.py --lista imagenes-candidatas/lista-banners-propios.csv --originales imagenes-candidatas/originales-propias --salida imagenes-candidatas/procesadas --fuentes imagenes-candidatas/fuentes-propias.csv` | **Sí** | 6 originales, **12 WebP**, 0 fallos |
| `python scripts/consolidar_fuentes.py` dos veces | **Sí** | Primera crea 27 filas, segunda **sin cambios** |
| Lectura inventario/archivos WebP con Pillow | **Sí** | 21 inventariadas, 6 seleccionadas; WebP válidos y bajo límites |
| `python -m unittest discover -s tests -p test_migracion_sqlite.py -v` | **Sí** | **3/3** pruebas SQLite de la Etapa 1 aprobadas; no toca PostgreSQL |
| `npm ci --ignore-scripts --dry-run --offline --no-audit --no-fund` | **Sí, intentado** | **NO aprobado**: `ENOTCACHED` para `is-arrayish`. `npm install` previo falló por DNS (`EAI_AGAIN`) |
| `docker compose up -d --build` y login contra PostgreSQL real | **No** | Docker y servidor PostgreSQL no disponibles en este entorno |
| `docker compose exec backend node scripts/crear-admin.js` | **No** | Requiere entorno Docker del propietario y base real |
| Seed imágenes conectado a PostgreSQL, importación SQLite, persistencia/backup | **No** | PENDIENTES: ejecutar en el equipo del propietario |

### Pruebas concretas de autenticación

Mediante Supertest, con dos cuentas simuladas (una ADMIN, una CLIENTE), se comprobó que: login incorrecto retorna 401; el login admin retorna un token válido; `/api/auth/sesion` acepta solo token admin; rechaza cliente (403), token sin firma correcta (401), token manipulado (401) y ausencia de token (401). La rutina admin se probó con un almacén simulado: primer alta, segundo restablecimiento sin duplicar, hash bcrypt costo 12, clave antigua invalidada, negativa a tocar un cliente con mismo teléfono y rechazo de claves de ejemplo. **Esto no prueba login con la base real.**

### Diagnóstico de login: no concluyente sin datos

El mensaje recibido decía literalmente `[pega aquí lo que muestra]`, `[pega aquí]` para los logs y `[importé el respaldo / dejé la base nueva con seed]` para el estado de base. No son observaciones. No es posible señalar una excepción concreta sin esos datos. Fallos plausibles (sin confirmar): `RUN_INITIAL_SEED=false` en base nueva sin administradores, claves desconocidas de las tres cuentas QA, o secrets JWT/configuración de la API. El flujo revisado utiliza `/api/auth/login`, bcrypt y JWT separados por rol; ahora la pantalla muestra el campo JSON `error` en lugar de perderlo y rechaza cuentas cliente. La verificación del guard del navegador **no convierte las páginas HTML estáticas en recursos privados**, pero las API administrativas mantienen comprobación JWT/rol.

**Declaración externa sin evidencia:** el propietario comunicó que Docker «funcionaba» en su equipo, salvo el login. Se registra como relato del propietario y **NO como una prueba ejecutada o verificada por el agente**.

### Reproducción final desde el ZIP limpio

Se extrajo el paquete a `tupperware-control-A/reproduccion/tupperware-yacuiba/` sin reutilizar datos privados: **14/14 pruebas Node**, **50/50 pruebas Python** y **3/3 pruebas SQLite** pasaron desde esa extracción. El primer intento de reproducir las 50 pruebas Python alcanzó 46 casos pero terminó por límite de tiempo del proceso; se repitió el conjunto completo en una segunda ejecución y **50/50 pasaron en 29,42 s**. Se verificó además que los **9/9 archivos sintéticos** de `data/raw` y `data/processed` son idénticos por SHA-256 a la Etapa 2 aprobada, y que los **12/12 WebP** propios cumplen límites de formato, tamaño y recorte. La validación no utilizó PostgreSQL ni datos personales.

## 4. Decisiones y razones

- No reutilizar cuentas de prueba para crear el administrador real: se crea/restablece manualmente con clave oculta, validación compartida con seed y costo 12.
- Conservación de `/uploads/banner/` y del resto de URLs guardadas en DB; el nuevo código usa rutas relativas como antes.
- Validar por magic bytes más Sharp; limitar 10 MiB y 30 MP; procesar EXIF y sRGB; usar nombres UUID para evitar colisiones.
- No cargar automáticamente banners ni imágenes en producción. Un seed manual copia archivos con verificación y crea únicamente registros inexistentes.
- Seleccionar solo versiones editadas 1–6 del ZIP propio; descartar serie 7 por marca/personaje ajeno; no afirmar que sean productos realmente disponibles.
- Marcador público estático para productos sin foto, **no** agregar fotos ficticias a la BD.
- Etapa 4 responsive/JS y Etapa 5 predicción aplazadas al Punto B y aprobación posterior, respectivamente.

## 5. Desviaciones y limitaciones

- `npm ci` no se pudo ejecutar por falta de red/caché. Se añadió Sharp 0.34.1 y se completaron sus entradas de lock usando metadatos locales, **sin verificación real de instalación en Docker**; el propietario debe ejecutar `docker compose up --build` y reportar si hay errores de dependencias.
- No hay comprobación real de fallos de middleware dentro de rutas Prisma; los tests de imagen usan Sharp y HTTP simulado. La limpieza de archivos posteriores a operaciones en PostgreSQL se revisó estáticamente, **no se probó end-to-end**.
- Las fotos propias fueron procesadas sin subida por API real; la auditoría de derechos y contenido visible solo es revisión visual preliminar. El propietario debe aprobarlas antes de uso público.
- Se añadieron comprobaciones de sesión al HTML admin como corrección de acceso en este control, no como rediseño responsive.

## 6. Discrepancias con documento maestro/repositorio real

- El respaldo autorizado solo tiene datos QA, **no catálogo comercial**; se mantiene dataset sintético y banners ambientales del propietario sin asociarlos a productos reales.
- En la aplicación la carpeta de banners se llama **`banner` (singular)** y en el esquema la columna `Banner.imagenUrl` almacena `/uploads/banner/...`; no se renombró.
- El frontend tiene seis páginas admin, incluida cupones (que carecía de guard explícito de frontend); todas cuentan ahora con comprobación de sesión.
- El usuario indica que Etapa 1 funciona en Docker, pero no se aportaron capturas/logs; el estado de la base y del login sigue indeterminado.

## 7. Pendientes, riesgos y mejoras

1. **Ejecutar en Docker real y enviar logs saneados**, captura del login (sin contraseñas ni JWT) y aclaración de si se importó el `.bak` o se inició una base vacía.
2. Ejecutar `docker compose config --quiet && docker compose up -d --build` y reportar `npm ci`/Prisma/Sharp. Al instalar, `cd backend && node --test tests/control-a.node.test.js tests/seguridad-tokens.node.test.js`.
3. Crear admin manual en contenedor (`sh scripts/crear-admin.sh` o PowerShell), comprobar login real y acceso al panel, deshabilitar los administradores QA y rotar `JWT_SECRET`.
4. En desarrollo, ejecutar seed manual con `SEED_IMAGES_ADMIN_PHONE`, comprobar seis banners persistentes y sus miniaturas, subir/reemplazar/eliminar imágenes y probar reinicio con `docker compose down` (sin `-v`).
5. Verificar que al eliminar fotos los registros y archivos se mantengan coherentes, incluso ante errores de base y rutas históricas compartidas.
6. Completar los pendientes de la Etapa 1 (doble importación con conteos, backup/restore y persistencia real), que la declaración del propietario no sustituye.
7. No comenzar Punto B (Etapa 4) ni Etapa 5 sin autorización. Actualizaciones registradas en `docs/PENDIENTES-MEJORAS.md`.
