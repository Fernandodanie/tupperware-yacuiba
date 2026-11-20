# REPORTE — Checkpoint A.2 · Separación de sesiones y banners

**Fecha:** 13 de noviembre de 2026
**Punto de control:** A.2, para revisión del propietario; **NO** se avanzó al B ni al C.

## 1. Resumen (máximo cinco líneas)

- Separados los logins `/api/auth/admin/login` y `/api/auth/cliente/login` con rechazo genérico del rol equivocado.
- Administrador utiliza `admin_token` / `admin_rol`; clientes conservan `token` / `rol`; no se cruzan sesiones al cerrar.
- Auditoría de login con `usuarioId`, `usuarioNombre` y tipo de sesión; teléfono enmascarado, sin claves.
- Límite temporal de diez intentos cada quince minutos por IP+teléfono, detrás de un proxy configurado explícitamente.
- Actualizado el formulario de banners a JPEG/PNG/WebP y 1920×1080 (16:9); capturas Playwright a 1440 y 390 px.

## 2. Archivos modificados y creados

**Backend:**
- `backend/src/modules/auth/auth.service.js`: login exige rol esperado sin cambiar los JWT por rol.
- `backend/src/modules/auth/auth.controller.js`: handlers específicos, error genérico y auditoría sin claves.
- `backend/src/modules/auth/auth.routes.js`: rutas nuevas; antigua `/api/auth/login` responde HTTP 410.
- `backend/src/middlewares/audit.js`: pasa `usuarioId` y `usuarioNombre` explícitos al servicio de auditoría.
- `backend/src/middlewares/login-rate-limit.js` (nuevo): ventana de 15 minutos, diez intentos por IP+teléfono.
- `backend/src/app.js`, `docker-compose.yml`, `.env.example`: `TRUST_PROXY=1` **solo detrás de Nginx en Compose**, 0 fuera de Docker.
- `backend/tests/checkpoint-a2.node.test.js` (nuevo); `backend/tests/control-a.node.test.js`, `auth.test.js`, `auditoria.test.js` adaptados a rutas nuevas.

**Frontend:**
- `frontend/login.html`: endpoint de administrador, almacén privado `admin_*`.
- `frontend/cliente-login.html`: deja de redirigir por una sesión administrativa almacenada.
- `frontend/js/api.js`: selección de token por `window.location.pathname.startsWith('/admin/')`; helper cliente usa endpoint cliente.
- `frontend/admin/{dashboard,productos,pedidos,cupones,reportes,logs}.html`: guardias, llamadas y cierres de sesión solo con claves administrativas.
- `frontend/admin/dashboard.html`: instrucción y `accept` del banner 16:9.
- `tests/browser/test_checkpoint_a2_playwright.py` (nuevo) y dos capturas evidenciales a 1440 y 390 px.
- `README.md`, `docs/PENDIENTES-MEJORAS.md`, `docs/PROGRESO.md` y reporte/checklist A.2 actualizados.

**No se tocaron:** modelos Prisma, migraciones, dataset EDA aprobado, procesamiento de imágenes, datos privados ni código de la Etapa 5.

### Estado de `package-lock.json` (punto solicitado)

**No se recibió en esta conversación un archivo `package-lock.json` adjunto independiente.** Solo estaba el `backend/package-lock.json` del ZIP del Punto A, y se conserva. Su `lockfileVersion` es 3 y sus 14 entradas de dependencias y devDependencies coinciden con `backend/package.json` (verificación programática). **No afirmamos haber aplicado un lock corregido distinto del disponible**. Se necesita que el propietario aporte ese archivo para completar esta parte.

## 3. Pruebas REALMENTE ejecutadas

Desde la raíz del proyecto preparado para el Checkpoint A.2 (Node 22.16.0 y Python + Playwright/Chromium). Se repitieron los tests de Node y Playwright desde una **extracción limpia del ZIP**, montando dependencias históricas solo fuera del entregable:

| Comando o comprobación | Resultado observado |
|---|---|
| `cd backend && npm ci --ignore-scripts --offline --no-audit --no-fund` | **FALLÓ**: `ENOTCACHED` en `is-arrayish`; falta entrada de caché. |
| `cd backend && npm ci --no-audit --no-fund --prefer-offline` | **FALLÓ**: `EAI_AGAIN` / DNS de `registry.npmjs.org` en `is-arrayish`. |
| Comprobación Node del lock raíz (`dependencies`, `devDependencies`) | **APROBÓ**: 14 coincidencias, 0 discrepancias. No reemplaza `npm ci`. |
| `cd backend && node --test tests/checkpoint-a2.node.test.js` | **7/7 APROBADAS**: rol/cliente, auditoría, límites, expiración, IP y guardias. |
| `cd backend && node --test tests/control-a.node.test.js tests/checkpoint-a2.node.test.js` | **15/15 APROBADAS**: seguridad, Sharp/ICC, seed, guardias y nuevo login. |
| `python -m unittest discover -s tests/browser -p 'test_*.py' -v` | **7/7 APROBADAS**, Chromium 144 y scripts HTML + `frontend/js/api.js` reales; `fetch` simulado. |
| Inspección de banners con Pillow | **6/6** archivos WebP con proporción 16:9 (1664×936). |
| Capturas `tests/browser/banner_1440px.png` y `banner_390px.png` | Renderizadas en Chromium con banner propio y CSS reales. Texto DOM dentro de límites del hero a ambas anchuras; animaciones concluidas antes de capturar. |
| `node --check` sobre archivos JS modificados | Sintaxis válida. |

Para ejecutar estas pruebas Node se recuperaron **dependencias de la copia histórica `node_modules` incluida en el ZIP original** en una ubicación temporal fuera del entregable. Eso permite comprobar la lógica, **pero NO prueba la instalación reproducible `npm ci` ni la construcción Docker**. El ZIP final excluye absolutamente `node_modules`.

**Límites de Playwright:** se usaron HTML y JavaScript reales (no una reescritura), pero el navegador del entorno bloquea la navegación HTTP local (`ERR_BLOCKED_BY_ADMINISTRATOR`). Por ello, el código real se cargó en memoria (`about:blank`), con un `fetch` que devuelve respuestas simuladas. El token por ruta administrativa se comprobó ejecutando la función real `getToken` con una ubicación simulada. Las capturas se hicieron con banner real y CSS real, pero **no con el backend ni con el carrusel dinámico alimentado por API real**. Las seis imágenes no incluyen texto promocional incrustado; no se han verificado visualmente las seis a cada ancho, solo una muestra y los tamaños de todas.

## 4. Decisiones y por qué

- **Ruta legacy** `/api/auth/login`: HTTP 410 con aviso de actualización, sin emitir JWT, para evitar sesiones de rol ambiguo.
- **Claves antiguas:** la sesión administrativa que quedaba en `token` y `rol` ya no se usa; debe iniciar sesión nuevamente. Los JWT vigentes del lado cliente no se invalidan automáticamente si sus firmas siguen siendo válidas.
- **Auditoría:** se registra `usuarioId` y nombre de sesiones exitosas a petición del propietario. En fallos no se revela existencia de cuenta ni rol, solo un teléfono enmascarado (`******NN`) y tipo de pantalla (`admin`/`cliente`). No se registran passwords ni hashes.
- **Límite:** diez intentos por combinación de IP y teléfono en una ventana fija de quince minutos; se devuelve 429 con `Retry-After`. Es un mapa **en memoria**, adecuado para un único proceso pero no consistente entre varias réplicas ni tras reinicios. Para despliegues con escala usar Redis o almacenamiento compartido.
- **Banners:** se corrigió el texto a 1920×1080 y formatos reales; no se recortaron los archivos propios ni se alteró el carrusel, que usa `object-fit:cover` y puede recortar extremos de fotografías en móvil. El texto HTML central fue visible y no quedó fuera del hero a 390 y 1440 px.

## 5. Desviaciones o limitaciones

- **Bloqueante pendiente:** no había un archivo corregido `package-lock.json` adjunto. Solo se preservó el del ZIP del Punto A. Para cumplir el punto 1 se necesita recibirlo y ejecutar `npm ci` en un equipo con red o caché completa.
- No se dispone de PostgreSQL, Prisma generado para este entorno ni Docker. No se ejecutó login contra la base del propietario, migración, reconstrucción Docker ni persistencia.
- El propietario declaró previamente que Docker «funcionaba», excepto login; **declaración sin evidencia adjunta**, no prueba técnica reproducida.
- Los administradores QA del respaldo no tienen contraseñas conocidas. Se conserva el script de recuperación del Punto A y no se presupone ninguna credencial.

## 6. Discrepancias detectadas

- Los dos formularios utilizaban la misma API y las mismas claves; ya corregido.
- La imagen principal usa un carrusel cuya altura cambia con viewport; las fotos aportadas son 16:9, no 1920×600 como indicaba el texto anterior.
- El `package-lock` corregido anunciado en la instrucción no figura entre las cargas disponibles, a diferencia del lock incluido en el ZIP anterior.

## 7. Pendientes y comandos para el propietario

1. Entregar el `backend/package-lock.json` corregido; después, desde `backend/`: `npm ci --no-audit --no-fund`. Registrar el código de salida y repetir con `docker compose build backend`.
2. En el equipo con Docker, **sin borrar volúmenes**: `docker compose up -d --build` y `docker compose logs --tail=80 backend` (redactar datos personales antes de compartir).
3. Con un admin real creado por `sh scripts/crear-admin.sh` o `./scripts/crear-admin.ps1`, probar `/login.html` con ADMIN y `/cliente-login.html` con CLIENTE. Verificar rechazos cruzados, que el panel use `admin_token`, y el cierre de cada sesión no borre la otra.
4. Simular diez intentos fallidos de acceso con un número de prueba, comprobar HTTP 429 y cabecera `Retry-After`. Nunca utilizar clientes reales para pruebas.
5. Revisar los seis banners con texto real del sitio en un teléfono físico y validar que el recorte móvil del producto sea comercialmente aceptable. Para la Etapa 4 se podrán ajustar componentes responsive sin tocar la lógica.
6. Ejecutar Jest contra PostgreSQL de **pruebas** (nunca producción), y verificar logs reales `LOGIN_EXITOSO`/`LOGIN_FALLIDO` con teléfono enmascarado.
7. Tras recibir «continúa», iniciar el Checkpoint B; el Checkpoint C y Etapa 5 permanecen fuera de alcance.
