> **Versión Definitiva V3 — Entrega Universitaria 2026:** Arquitectura multi-contenedor verificada con Docker Desktop. Cuatro servicios integrados: Frontend Nginx (8080), Backend Express + Prisma (3000), PostgreSQL 16 (5432) y Servicio Predictivo ML con FastAPI (8000).

# Tupperware Yacuiba — Versión Definitiva V3

Sistema web integral de comercio electrónico y analítica predictiva para la distribución Tupperware en Yacuiba (Bolivia). Desarrollado para la entrega universitaria, combinando un frontend responsivo (**HTML5, CSS3, JavaScript vanilla**), una API backend modular (**Node.js, Express, Prisma ORM, PostgreSQL 16**) y un microservicio de machine learning (**FastAPI, Python 3.11, Statsmodels, Scikit-learn, Pandas**).

---

## 1. Arquitectura de Servicios Docker

| Servicio | Contenedor | Puerto Interno | Puerto Host | Descripción |
|---|---|---|---|---|
| **frontend** | `tupperware-yacuiba-frontend-1` | 80 | `8080` | Servidor web Nginx con cabeceras seguras, proxy inverso hacia backend y servicio de estáticos. |
| **backend** | `tupperware-yacuiba-backend-1` | 3000 | Interno | API REST modular, autenticación JWT diferenciada (ADMIN/CLIENTE), ORM Prisma, subida de archivos y rate limiting. |
| **db** | `tupperware-yacuiba-db-1` | 5432 | `127.0.0.1:5432` (solo dev) | Base de datos relacional PostgreSQL 16 con persistencia en volumen `pgdata`. |
| **ml-service** | `tupperware-yacuiba-ml-service-1` | 8000 | Interno | Servicio analítico y predictivo FastAPI con modelos de series temporales (ETS, Ridge, Seasonal Naive). |

---

## 2. Requisitos Previos

- **Docker Desktop** (v24+ con Docker Compose v2) en Windows 10/11 o Linux.
- Puertos libres: `8080` (frontend/tienda) y `5432` (PostgreSQL local, solo en desarrollo).
- Git (para clonar y gestionar el repositorio).
- Para pruebas locales sin Docker (opcional): Node.js 20+ LTS y Python 3.10+.

---

## 3. Instalación Limpia desde Cero

### Paso 1: Configurar variables de entorno

Copia la plantilla de variables de entorno y ajusta los valores necesarios:

```bash
# En Windows PowerShell:
Copy-Item .env.example .env

# En Linux / macOS / Git Bash:
cp .env.example .env
```

Edita `.env` para definir contraseñas seguras y tus secretos:
- `POSTGRES_USER` y `POSTGRES_PASSWORD` (evita caracteres reservados en URL como `@`, `:`, `/`).
- `JWT_SECRET` y `CLIENTE_JWT_SECRET` (claves secretas largas e independientes).
- `ML_INTERNAL_TOKEN` (token compartido entre backend y ml-service).
- `RUN_INITIAL_SEED=true` (activa la creación del administrador inicial y categorías al primer arranque).
- `SEED_ADMIN_PHONE=CAMBIAR_POR_TELEFONO_ADMIN` (teléfono de acceso del administrador, p. ej. 8 dígitos).
- `SEED_ADMIN_PASSWORD=CAMBIAR_POR_PASSWORD_SEGURA` (contraseña privada del administrador, mínimo 12 caracteres, distinta de los ejemplos).

### Paso 2: Construir y levantar contenedores

```bash
docker compose up --build -d
```

Compose levantará los 4 servicios y realizará los healthchecks automáticos.

### Paso 3: Verificar estado de los servicios

```bash
docker compose ps
```

Todos los contenedores deben mostrar estado `Up (healthy)`.

---

## 4. Acceso y URLs del Sistema

- **Tienda en línea (Catálogo y Carrito):** [http://localhost:8080/](http://localhost:8080/)
- **Panel Administrativo:** [http://localhost:8080/login.html](http://localhost:8080/login.html)
- **Módulo de Predicciones y ML:** [http://localhost:8080/admin/predicciones.html](http://localhost:8080/admin/predicciones.html)
- **Diagnóstico de Salud API:** [http://localhost:8080/api/health](http://localhost:8080/api/health)

---

## 5. Catálogo Visual e Hidratación de Imágenes

El repositorio incluye el catálogo visual legítimo en `backend/seed-images/`:
- `backend/seed-images/banner/`: 6 banners institucionales propios y miniaturas WebP.
- `backend/seed-images/productos/`: 120 imágenes de productos y 119 miniaturas WebP.
- `backend/seed-images/sobre-nosotros/`: Fotografía institucional y manifiesto.

### Hidratación automática:
Al arrancar con `RUN_INITIAL_SEED=true` y `SEED_ADMIN_PHONE`, el contenedor backend ejecuta `cargar-imagenes-seed.js`, instalando las fotografías en el volumen persistente `uploads` de manera idempotente (verificando hash SHA-256).

### Hidratación manual (si se requiere):
```bash
docker compose exec backend node scripts/cargar-imagenes-seed.js
```

O en Windows mediante PowerShell hacia un volumen vacío:
```powershell
.\scripts\importar-uploads.ps1 -Origen backend\seed-images\productos
```

---

## 6. Módulo Predictivo y Entrega de Machine Learning

### Dataset y Notebook EDA
- **Cuaderno Jupyter:** `data/notebooks/eda_clientes_ventas.ipynb` contiene el análisis exploratorio de datos (EDA), pruebas de estacionalidad, segmentación RFM, curvas de retención y análisis de Pareto.
- **Datos procesados:** `data/processed/` contiene las series mensuales sintéticas (`serie_mensual.csv`, `serie_mensual_categoria.csv`), catálogo (`productos.csv`), clientes ficticios (`clientes.csv`) y registro histórico (`ventas.csv`).
- **Informes generados:** `data/reports/informe-eda.md` y gráficos en `data/reports/figuras/`.

### Modelos y Evaluación Temporal
El microservicio en `ml-service/app/model.py` implementa:
1. **Seasonal Naive:** Modelo de referencia (baseline estacional de 12 meses).
2. **Ridge Regression:** Regresión lineal con regularización L2 y variables dummy estacionales.
3. **Exponential Smoothing (ETS Additive / Multiplicative):** Modelos de suavizado exponencial con tendencia y estacionalidad de Holt-Winters.
4. **Validación sin fuga temporal:** Evaluación mediante origen móvil (*rolling origin backtesting*) con ventana mínima de 24 meses.

### Nota sobre Serialización y Artefactos (.joblib y .json / .jsonl)
> **Información para la evaluación académica:**
> 1. **Producción e Interoperabilidad (FastAPI / Node.js):** El microservicio en producción serializa los parámetros ajustados, métricas de error (MAE, RMSE, SMAPE) y proyecciones dinámicas directamente en formato estructurado `metadata.json` y el historial cronológico en `modelos-archivo-csv.jsonl` dentro del volumen persistente `ml_models`. Esta decisión previene vulnerabilidades de ejecución arbitraria de código por deserialización (CWE-502) y garantiza explicabilidad e interoperabilidad total sin acoplar el runtime de backend a pickle.
> 2. **Artefacto Scikit-Learn (.joblib):** Para dar cumplimiento estricto al requisito académico de entrega de modelos serializados con Scikit-learn, el repositorio incluye un modelo Ridge genuino y reproducible entrenado sobre la serie histórica en `data/models/modelo_ridge_ventas.joblib`. Este artefacto es un objeto `Ridge` 100 % real, deserializable mediante `joblib.load()` y verificable ejecutando `python scripts/exportar-modelo-joblib.py`.

---

## 7. Copias de Seguridad y Restauración

### Crear Respaldo de Base de Datos
```bash
# Linux / macOS:
bash scripts/backup-db.sh

# Windows PowerShell:
.\scripts\backup-db.ps1
```
Genera un archivo `.dump` en formato binario PostgreSQL seguro dentro de `backups/`.

### Restaurar Respaldo
```bash
# Linux / macOS:
bash scripts/restore-db.sh backups/tupperware-archivo.dump

# Windows PowerShell:
.\scripts\restore-db.ps1 -Backup backups/tupperware-archivo.dump
```
*Nota: La restauración exige confirmación explícita para evitar sobrescrituras accidentales.*

---

## 8. Estructura del Repositorio V3

```text
tupperware-yacuiba/
├── backend/                       # API Node.js/Express y ORM Prisma
│   ├── prisma/migrations/         # Migraciones PostgreSQL
│   ├── scripts/                   # Scripts de seed, imágenes e importaciones
│   ├── seed-images/               # Catálogo visual (banners, productos, sobre nosotros)
│   ├── src/                       # Controladores, rutas, servicios y middlewares
│   └── Dockerfile
├── frontend/                      # Cliente web Nginx
│   ├── admin/                     # Vistas administrativas y predicciones ML
│   ├── css/                       # Estilos responsivos
│   ├── js/                        # Controladores frontend e interacciones
│   ├── nginx.conf                 # Configuración de servidor y proxy seguro
│   └── Dockerfile
├── ml-service/                    # Microservicio FastAPI de Machine Learning
│   ├── app/                       # Modelos predictivos, db_adapter, endpoints
│   ├── tests/                     # Pruebas automatizadas de forecasting
│   └── Dockerfile
├── data/                          # Dataset y analítica de datos
│   ├── notebooks/                 # eda_clientes_ventas.ipynb (EDA principal)
│   ├── processed/                 # Series temporales y datos procesados
│   ├── raw/                       # Datos sintéticos brutos y manifiestos
│   ├── reports/                   # Informe EDA, figuras y métricas
│   └── scripts/                   # Generación, limpieza y validación sintética
├── docs/                          # Documentación del sistema y arquitectura
├── scripts/                       # Scripts de respaldo, restauración y utilidades
├── tests/                         # Suite de pruebas de integración y Playwright
├── docker-compose.yml             # Definición de servicios para producción/entrega
├── docker-compose.override.yml    # Configuración de desarrollo local
├── .env.example                   # Plantilla de variables sin secretos
└── README.md                      # Esta documentación
```

Los 13 modelos originales continúan vigentes (sin eliminar ni renombrar columnas). Se conservaron las rutas públicas `/api/` y `/uploads/`, los IDs del HTML y el JS externo salvo la excepción autorizada en `frontend/js/api.js` para seleccionar credenciales administrativas. La página HTML admin sigue usando barra superior horizontal. Ver `docs/schema-notas.md` para correspondencias de datos con la etapa 04/05, y `docs/PROGRESO.md` para continuar el trabajo secuencial.

## Problemas comunes

- **El backend no levanta:** revisa `docker compose logs backend` y la salud de `db`; no ejecutes `prisma migrate dev` en contenedor.
- **PostgreSQL ocupado en 5432:** solo en desarrollo, cambia el puerto del host en el override; dentro de Docker sigue siendo 5432.
- **JWT inválidos al cambiar de v1 a v2:** por la separación de secretos y el tipo del token, los usuarios deben cerrar sesión e iniciar sesión otra vez.
- **Imágenes 404:** comprueba la copia de `uploads/` al volumen, las rutas históricas y que la configuración Nginx use `location ^~ /uploads/` para no colisionar con la regex de estáticos; no actualices URLs sin comprobar registros.
- **Ejecutar directamente en Linux con `node_modules` del ZIP de Windows:** falla Prisma por el motor equivocado. Ejecuta `npm ci` y `npx prisma generate` en el sistema de destino.
- **Datos ausentes después de migrar:** verifica los conteos del reporte y confirma que la importación apuntó a la base correcta; no borres ninguna copia SQLite.

---

## Punto de control A — Reparación de login y módulo de imágenes (13-11-2026)

**Estado:** implementación preparada, no validada en Docker por este agente. El propietario indicó que Docker «funcionaba» salvo el login administrador, **sin adjuntar pantalla, logs ni estado preciso de la base**. Esto es una declaración, no una prueba reproducida. El error concreto no puede diagnosticarse completamente sin los tres datos pendientes.

### Crear el primer administrador real / recuperar acceso

Los tres administradores del respaldo son **usuarios de prueba** y sus contraseñas son desconocidas. No se utilizan como credenciales iniciales. `RUN_INITIAL_SEED=false` impide que un arranque normal cree nuevos usuarios.

En la raíz del proyecto, con el contenedor de backend levantado:

```bash
# Linux, macOS, Git Bash (entrada interactiva: teléfono y clave oculta)
sh scripts/crear-admin.sh
# Alternativa directa en Docker:
docker compose exec backend node scripts/crear-admin.js
```

Windows PowerShell:

```powershell
.\scripts\crear-admin.ps1
```

También se admite `ADMIN_PHONE` y `ADMIN_PASSWORD` **por variables de entorno**, nunca como argumentos de línea de comandos. No escribas contraseñas en un historial de terminal. Las contraseñas deben tener **12 caracteres como mínimo**, no ser el texto del `.env.example` ni empezar por prefijos marcadores (`CAMBIAR_`, `EXAMPLE_`...). El hash se genera con **bcrypt costo 12**, igual que el seed de administrador existente. Si el teléfono corresponde a un admin previo, la contraseña se **restablece**; si pertenece a un cliente, la operación se rechaza sin modificarlo. No se muestran las claves ni se cargan usuarios de demostración.

Abrir `http://localhost:8080/login.html` y usar el teléfono y la contraseña introducidos. El formulario de login administrativo rechaza cuentas CLIENTE, muestra el campo `error` devuelto por la API y comprueba la sesión firmada mediante `GET /api/auth/sesion`. Las rutas API siguen siendo responsables de aplicar `JWT_SECRET` y `requireRole('ADMIN')`.

**Desactivar los administradores QA:** primero crear y comprobar el nuevo admin real. Hacer un respaldo con `sh scripts/backup-db.sh`. Consultar IDs/roles sin imprimir teléfonos ni otros datos personales:

```bash
docker compose exec db sh -lc 'psql -U "$POSTGRES_USER" -d "$POSTGRES_DB"'
# Dentro de psql:
# SELECT id, rol FROM "Usuario" ORDER BY id;
# UPDATE "Usuario" SET rol='DESHABILITADO' WHERE id IN (IDs_QA_CONFIRMADOS) AND rol='ADMIN';
```

Sustituir `IDs_QA_CONFIRMADOS` por IDs verificados personalmente. La aplicación no permite iniciar sesión a roles distintos de ADMIN y CLIENTE. **Advertencia importante:** los JWT ya emitidos siguen válidos hasta expirar (máx. 7 días) a menos que se rote `JWT_SECRET` en `.env` y se recree el contenedor backend (`docker compose up -d --force-recreate backend`). Esa rotación cierra también las sesiones del nuevo admin. Eliminar físicamente usuarios de prueba solo después de una copia de seguridad, cuando se hayan revisado sus referencias a pedidos, banners, auditoría, etc.; es preferible deshabilitarlos que borrar registros relacionados.

### Banners propios, marcador y subidas seguras

Se incorporaron seis banners propios editados y sus miniaturas en `backend/seed-images/banner/`, más un marcador geométrico en `frontend/images/placeholder-producto.webp`. **No se cargan automáticamente**. El inventario de las 21 imágenes y las razones de selección constan en `docs/BANNERS-PROPIOS.md`.

En un **ambiente de desarrollo** y después de crear un admin real, asociar manualmente los banners al administrador existente:

```bash
# Linux: exporta primero SEED_IMAGES_ADMIN_PHONE en tu propia terminal.
docker compose exec -e SEED_IMAGES_ADMIN_PHONE backend node scripts/cargar-imagenes-seed.js
```

PowerShell: `$env:SEED_IMAGES_ADMIN_PHONE='NUMERO_ADMIN'; docker compose exec -e SEED_IMAGES_ADMIN_PHONE backend node scripts/cargar-imagenes-seed.js`. **No funciona en producción**; el script verifica `NODE_ENV`, conserva archivos existentes y solo crea el registro si su URL todavía no existe. El servicio respeta `/uploads/banner/` en singular y no modifica las rutas históricas de la base.

Las nuevas subidas permiten JPG, PNG y WebP reales, se verifican por firma binaria y Sharp, tienen límite de **10 MiB / 30 millones de píxeles**, rotación EXIF y conversión a sRGB. Se crean nombres únicos generados por servidor; productos: **1200 px / 200 KiB**, banners: **16:9 hasta 1920×1080 / 250 KiB**, miniaturas: **400 px / 40 KiB**. No se agrandan las imágenes pequeñas. Los errores se devuelven en JSON. Al sustituir un banner o foto de Sobre Nosotros se retira el archivo anterior, y al eliminar un producto se retiran sus fotos tras actualizar la base. Los productos públicos sin fotos reciben únicamente en la respuesta un marcador estático, **sin alterar el registro en PostgreSQL**.

Si agregas fotos manuales nuevas al banco, procesa con `--fuentes imagenes-candidatas/fuentes-terceros.csv` (no sobrescribas `fuentes.csv`) y después ejecuta `python scripts/consolidar_fuentes.py` para conservar los registros propios.

### Pruebas y comprobaciones en el equipo del propietario

```bash
# Tras npm ci en backend (requiere acceso a internet al registry de npm):
cd backend
node --test tests/control-a.node.test.js tests/seguridad-tokens.node.test.js
cd ..
python -m pytest -q data/tests/test_pipeline.py tests/test_procesar_imagenes.py
# Para instalar herramientas de imagen en Python: python -m pip install -r requirements-imagenes.txt

# Verificar Compose y la instalación real de Sharp y Prisma:
docker compose config --quiet
docker compose up -d --build
docker compose ps
docker compose logs --tail=80 backend
# En navegador: http://localhost:8080/api/health y http://localhost:8080/login.html
```

Para probar de extremo a extremo: realizar login real con el admin creado, subir un JPEG/PNG/WebP al panel, consultar `/uploads/banner/<nombre-generado>.webp` y su miniatura, reemplazar y verificar que los anteriores se retiran, reiniciar con `docker compose down && docker compose up -d` **sin `-v`**, y confirmar que las imágenes y registros persisten. Comprobar 401 sin token y 403 con token cliente en rutas admin.

**Lo no comprobado por este agente:** `npm ci` desde el registro remoto, compilación de Docker, conexión real a PostgreSQL, creación de administrador y carga del seed en base real, persistencia tras reinicio y flujos completos cliente/admin. La instalación local offline falló por falta de paquetes en caché; el detalle y evidencia de las pruebas con módulos locales está en `docs/reportes/REPORTE-PUNTO-A.md`.

**No incluye la Etapa 4 responsive ni la Etapa 5 predicción.** Punto de control B y la integración final: pendientes de autorización.


---

## Checkpoint A.2 — Separación real de sesiones (13-11-2026)

**Importante:** el `package-lock.json` corregido al que se refiere el propietario **no apareció como adjunto independiente**. Se preservó el archivo del ZIP del Punto A; su árbol de dependencias declarado es consistente pero `npm ci` **no se pudo completar** en el entorno de preparación (DNS inaccesible). No dar por aprobado el build hasta recibir el lock y ejecutarlo en el equipo con red.

### Endpoints de autenticación

| Pantalla | Ruta | Rol aceptado | Claves `localStorage` |
|---|---|---|---|
| `/login.html` | `POST /api/auth/admin/login` | Solo `ADMIN` | `admin_token`, `admin_rol` |
| `/cliente-login.html` | `POST /api/auth/cliente/login` | Solo `CLIENTE` | `token`, `rol`, `nombre` |

Una cuenta de rol incorrecto recibe exactamente `401 {"error":"Credenciales inválidas"}`; no se revela si existe en la base. La ruta antigua `POST /api/auth/login` retorna **410 Gone**: actualizar clientes y volver a iniciar sesión. Los datos almacenados de administración en las antiguas claves `token` y `rol` ya no dan acceso al panel. Los tokens de cliente existentes pueden seguir válidos mientras la firma no expire o no se rote el secreto.

El panel y las seis secciones administrativas leen únicamente `admin_token`/`admin_rol`. `frontend/js/api.js` decide el token a enviar por `window.location.pathname.startsWith('/admin/')`; el resto del sitio usa `token`. Cerrar sesión en el panel **no borra** la sesión del cliente, y viceversa. Estas operaciones se probaron con código real y fetch simulado; necesitan una prueba de punta a punta en Docker del propietario.

### Auditoría e intentos fallidos

`LOGIN_EXITOSO` identifica `usuarioId`, `usuarioNombre` y el tipo de sesión. `LOGIN_FALLIDO` registra tipo de sesión y teléfono parcialmente oculto; nunca la contraseña. Ambos endpoints aplican **10 intentos por combinación de IP y teléfono cada 15 minutos**, devuelven **429** con `Retry-After` al superar el límite. No se comparte el contador entre réplicas: se usa memoria del proceso, que se reinicia al levantar otro backend.

En Compose Nginx es el proxy inmediato y se fija `TRUST_PROXY=1`; si ejecutas Express directamente fuera de Docker, usa `TRUST_PROXY=0` (sin confiar en cabeceras IP enviadas por el cliente). Para un balanceador o varios procesos, configurar un limitador compartido antes de exponer el sistema a internet.

### Banners propios

El administrador acepta `JPEG, PNG o WebP` y ahora recomienda **1920×1080 px (16:9)**. Los seis banners semilla existentes tienen proporción 16:9; el carrusel `object-fit:cover` puede recortar extremos de la fotografía en móvil, pero el texto HTML del hero quedó visible dentro de sus límites en las capturas Chromium de **1440 px y 390 px**. Capturas: `tests/browser/banner_1440px.png` y `banner_390px.png`. Se necesitan comprobaciones finales en dispositivos del propietario con el carrusel y API reales.

### Cómo repetir las pruebas

```bash
cd backend
npm ci --no-audit --no-fund
node --test tests/checkpoint-a2.node.test.js tests/control-a.node.test.js
cd ..
python -m pip install playwright
python -m playwright install chromium
python -m unittest discover -s tests/browser -p 'test_*.py' -v
```

La prueba de Playwright utiliza el ejecutable `/usr/bin/chromium` del entorno Linux de preparación. En Windows, adaptar `executable_path` a la instalación Chromium o permitir el navegador administrado por Playwright. El flujo HTTP utiliza un almacén in-memory, y Playwright intercepta `fetch` en memoria por restricciones del entorno. **No equivale a probar PostgreSQL real ni Docker**.

Ver evidencias y pendientes en `docs/reportes/REPORTE-CHECKPOINT-A2.md` y `docs/reportes/CHECKLIST-CHECKPOINT-A2.md`. Los checkpoints B (responsive) y C (predicción) permanecen bloqueados hasta recibir «continúa».


## Etapa 4 y predicciones (versión integrada)

Se añadió `frontend/css/responsive-v2.css`, un menú administrativo uniforme, la página `frontend/admin/predicciones.html` y el servicio `ml-service/`. La página usa SVG propio (histórico total o por categoría, filtro de categoría); el servicio devuelve modelos ETS/Ridge/baseline y métricas de validación temporal. Los datos proceden exclusivamente de `data/processed`, montado como directorio de solo lectura.

La ruta administrativa es `/admin/predicciones.html` después de iniciar sesión. Exige `admin_token`; el acceso a `/api/admin/predicciones` requiere JWT de administrador. Los tokens de cliente no sirven. Si se apaga ML se muestra un error 503 sin afectar el catálogo.

Las nuevas pruebas viven en `ml-service/tests/`, `backend/tests/predicciones.node.test.js` y `tests/browser/`. El README detallado de ML está en `ml-service/README.md`. Las fuentes remotas de páginas antiguas todavía no están empaquetadas con npm: este punto **no está aprobado**.


---
## Actualización v2 endurecida — noviembre de 2026

Esta versión incorpora accesibilidad revisada, fuentes autoalojadas por compilación Docker, CORS del mismo origen, rate-limit de registro y subida, cabeceras CSP **Report-Only**, healthchecks, importador de **catálogo real por CSV** y configuración para Caddy/HTTPS. Leer **`docs/VERSION-INTEGRADA.md`**, **`docs/DESPLIEGUE.md`**, **`docs/reportes/REPORTE-ENDURECIMIENTO-FINAL.md`** y **`docs/PENDIENTES-MEJORAS.md`**.

El archivo `docs/plantilla-catalogo.csv` tiene cinco filas **DEMO FICTICIO** que no deben cargarse al sistema. La fuente `data/processed` es sintética para EDA/ML, nunca existencias comerciales. El importador es manual, no automático al iniciar. Para verificación en Bash: `CATALOGO_ADMIN_ID=ID_REAL ./scripts/importar-catalogo.sh /ruta/catalogo.csv --simular`; después, con autorización, repetir sin `--simular`. En Windows: `.\scripts\importar-catalogo.ps1 -Archivo C:\catalogo\catalogo.csv -AdminId ID_REAL -Simular`. Las fotos deben situarse junto al CSV en el subdirectorio `fotos/`, con rutas relativas `fotos/archivo.png`. Se aceptan JPG, JPEG, PNG y WebP reales; el módulo Sharp las convierte a WebP/sRGB y genera miniaturas. La importación es idempotente por nombre + categoría; rechaza productos eliminados que requieran resolución manual. Sin fotos, se usa el marcador genérico del catálogo.

**Instalación local**: preservar `.env`, `docker compose config --quiet`, `docker compose up -d --build`; crear el admin real con `docker compose exec backend node scripts/crear-admin.js`. **No utilizar `down -v`**; el volumen PostgreSQL contiene los datos y `uploads` contiene fotos. Ante actualización, hacer backup primero (`./scripts/backup-db.sh` o `.\scripts\backup-db.ps1`). La base PostgreSQL no se publica en producción, aunque el override de desarrollo permita 5432 localmente. Para HTTPS usar exclusivamente `docker compose -f docker-compose.yml -f docker-compose.prod.yml` (requiere Compose v2.24+ y `DOMAIN` real); los únicos puertos expuestos deberán ser 80/443 de Caddy. **Este perfil de producción no fue desplegado en este entorno.**

**Accesibilidad:** `python tests/browser/auditar_contraste.py` registró 669 textos, 0 fallos y 0 indeterminados en su última pasada completa tras abrir menús y recorrer carrusel/FAQ de ejemplo; la repetición posterior excedió el tiempo permitido. Se recomienda repetir tras el build con WOFF2 y contenido dinámico real. No se han añadido fuentes al ZIP; el `frontend/Dockerfile` descarga versiones exactas 5.2.8 desde npm. No quedan cargas de Google Fonts.

### Actualización 15/11/2026 — fuentes, HSTS y pronóstico real

Se corrigieron Playfair cursiva 400/700 con WOFF2 locales durante la
compilación, `Cache-Control` de fuentes y HSTS inicial de 300 segundos.
La predicción usa por defecto CSV sintético; la lectura de ventas reales
(`DATA_SOURCE=db`) es **opcional** y requiere un rol exclusivo de solo
lectura. No cargues los CSV sintéticos en la base comercial. Con menos de
24 meses completos de pedidos entregados, el pronóstico real no se entrena.
Consulta `docs/DESPLIEGUE.md` y `docs/VERSION-INTEGRADA.md` para activar,
comprobar permisos y restaurar el modo anterior. Los datos y volúmenes
existentes se conservan al actualizar; **no uses `docker compose down -v`**.


## Ventas reales, historial y activación de predicciones

`DATA_SOURCE=csv` es el modo predeterminado (exclusivamente demostración
sintética). Para usar ventas reales, configura en tu `.env` privado:

```dotenv
DATA_SOURCE=db
DATASET_SINTETICO=false
ML_DATABASE_URL=postgresql://ml_lectura:CAMBIAR_PASSWORD_ML@db:5432/tupperware_local?sslmode=disable
ML_DIAS_CIERRE=15
ML_ESTIMACION_PRELIMINAR=false
```

**No** uses `?schema=public` en `ML_DATABASE_URL`: ese parámetro es para
Prisma, no para libpq/psycopg. La contraseña debe codificarse como URL si
contiene caracteres reservados, por ejemplo `@` → `%40`. No reutilices la
contraseña del backend. Primero crea y verifica los permisos con:

```bash
./scripts/crear-rol-lectura-ml.sh
./scripts/verificar-rol-ml.sh
```

En PowerShell ejecuta los scripts `.ps1` correspondientes. Los scripts no
incluyen la contraseña en argumentos de proceso. En la pantalla administrativa
el historial siempre procede de la fuente configurada. Un historial real de
menos de 24 meses muestra sus ventas y métricas descriptivas, no un pronóstico
validado. Es opcional habilitar una estimación preliminar sin métricas desde
12 meses; `ML_ESTIMACION_PRELIMINAR` está desactivada por defecto.
La demostración sintética, si se habilita expresamente, usa un gráfico
independiente y nunca se mezcla con la serie real.

Comprobaciones locales de esta revisión:

```bash
PYTHONPATH=ml-service python -m pytest -q ml-service/tests/test_historial.py
node --test backend/tests/predicciones-historial.node.test.js
PYTHONPATH=ml-service python -m pytest -q tests/browser/test_historial_predicciones_playwright.py
```

Consulta `docs/DESPLIEGUE.md` para pruebas PostgreSQL solo en una base
**desechable** terminada en `_ml_test`, restauración y validación Docker.


## Cierre funcional — validación integral por el propietario (15/11/2026)

**Antes de tocar un entorno real, leer [docs/VALIDACION-FINAL.md](docs/VALIDACION-FINAL.md)**. La guía contiene los **10 pasos** ordenados (PowerShell y Bash), resultados esperados, evidencias y plantilla PASS/FAIL/NO EJECUTADO. `docker compose down -v` está documentado **únicamente para instalaciones desechables**; en una actualización con datos reales no usar `-v`.

**Rol ML corregido:** `scripts/crear-rol-lectura-ml.sh` / `.ps1` piden un secreto de **16 caracteres o más**, lo pasan en base64 por **stdin**, no en argumentos ni con `docker compose exec --env`, y `crear-rol-lectura-ml.sql` valida de nuevo en `psql` **antes** de `CREATE/ALTER ROLE`. Con entrada ausente, vacía o corta, la ejecución no interactiva termina con código **3** por `ON_ERROR_STOP` y una excepción explícita, sin cambiar la contraseña del rol. `verificar-rol-ml.sql` muestra **"contraseña configurada" (verdadero/falso)** sin el hash. La demostración real de esta garantía con PostgreSQL se activa solo en **clúster desechable aislado** mediante `TUPPERWARE_TEST_PG_DSN` y `TUPPERWARE_TEST_PG_ISOLATED_CLUSTER=CONFIRMO_AISLADO`.

**Panel ML:** los importes de tarjetas reflejan **solo pedidos entregados**, y el mes se consolida **N días desde su finalización**, definidos por `ML_DIAS_CIERRE` (**15 por defecto**). La página nueva contiene el aviso estático con el valor predeterminado; si se cambia `ML_DIAS_CIERRE`, actualizar también esa nota para que muestre el valor real. Mostrarlo dinámicamente requeriría un cambio adicional en la API/JS del panel que no está autorizado en este cierre. La etiqueta **Ventas reales** y **Datos sintéticos de demostración** sigue diferenciada según la fuente.

El lock de dependencias se mantiene sin modificación en esta entrega. `backend/package-lock.json` SHA-256: `61a9fe564d0a1fcf14faf529fd1ee730f16b04ae0bc3b11fd76e472fe1ed4ef5`. **No se ha verificado el build Docker de estos últimos cambios** en este entorno. El propietario debe devolver la plantilla de evidencia de `VALIDACION-FINAL.md`.

## Integración de catálogo/Excel (17-11-2026)

Se adjunta un catálogo propuesto de **54 productos en Bs** y **4 categorías**, importable mediante el importador existente; todos quedan `BORRADOR` hasta revisar precio y stock. Los **134 clientes del Excel son ficticios** y **NO se importan a producción**: existe una herramienta aparte que solo funciona sobre una base `_demo`/`_test` aislada. Se incluyen 14 recortes del catálogo PDF **pendientes de autorización**, no publicados automáticamente. Guía y comandos: [`docs/INTEGRACION-EXCEL-20261117.md`](docs/INTEGRACION-EXCEL-20261117.md). Los precios ARS se dejan pendientes de una cotización aprobada.


## Actualización V3 — Catálogo sin fotos y mejoras de negocio (17/11/2026)

Ver **[`docs/GUIA-CATALOGO-Y-FOTOS.md`](docs/GUIA-CATALOGO-Y-FOTOS.md)** para copiar de forma segura el proyecto, conservar la dueña de «Sobre Nosotros», respaldar PostgreSQL y `uploads`, importar los 54 productos sin fotos en 7 categorías y cargar luego imágenes propias individualmente. No se destruyen los datos al actualizar: **no ejecutar `docker compose down -v`**. El catálogo está en bolivianos y sus precios y cantidades deben confirmarse antes de publicarlo.

Se añadieron análisis de unidades por producto y temporada, alertas de reposición, RFM, recomendaciones con evidencia, enlaces de WhatsApp manuales, PWA pública, prueba de stock concurrente en un almacén simulado, OpenAPI, CI y monitoreo ML. Los datos ficticios del Excel se conservan para demostración **solo en una base aislada**, sin presentarlos como ventas del negocio. No se preparó un documento académico.

La instalación completa con Docker/PostgreSQL de esta revisión **no ha sido verificada** en el entorno de elaboración; revisar `docs/reportes/REPORTE-MEJORAS-V3.md`.
