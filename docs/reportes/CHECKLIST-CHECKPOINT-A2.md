# CHECKLIST — Checkpoint A.2

| Criterio | Estado | Evidencia |
|---|---|---|
| `package-lock.json` corregido aplicado | **PENDIENTE** | No se encontró archivo independiente adjunto; se conservó el lock existente. |
| `npm ci` en entorno limpio | **NO APROBADO** | `ENOTCACHED` offline y `EAI_AGAIN` online, ambos en `is-arrayish`. |
| Login exclusivo ADMIN / CLIENTE | **PROBADO** | `node --test tests/checkpoint-a2.node.test.js` con almacén in-memory. |
| Cruce de roles = 401 genérico | **PROBADO** | Mismas respuestas y sin tokens. |
| Ruta antigua retiradas del uso | **PROBADO** | `POST /api/auth/login` devuelve 410. |
| Separación de almacenamiento del frontend | **PROBADO** | Inspección de seis guardias, JS real en Playwright. |
| Cliente login no redirige por admin almacenado | **PROBADO EN SIMULACIÓN** | Playwright 7/7; HTML + JS reales, `fetch` de prueba. |
| Logout independiente | **PROBADO EN PARTE** | Admin comprobado estáticamente en seis páginas; logout cliente probado con JS real en Playwright. Docker pendiente. |
| Auditoría: usuarioId, nombre, tipo de sesión | **PROBADO** | Captura del objeto persistido en almacén falso, sin PostgreSQL. |
| Auditoría: teléfono enmascarado, sin passwords | **PROBADO** | Test `LOGIN_FALLIDO`, verificación de JSON de auditoría. |
| Límite 10/15 por IP+teléfono | **PROBADO EN MEMORIA** | Test de 429, Retry-After, IP distinta y expiración. |
| Límite en Docker real detrás de Nginx | **PENDIENTE** | `TRUST_PROXY=1` configurado en Compose; no hay Docker local. |
| Formato banner JPEG/PNG/WebP + 16:9 | **VERIFICADO EN CÓDIGO** | Campo file y texto corregidos. |
| Texto hero visible a 1440 y 390 px | **PROBADO EN CHROMIUM** | Capturas y bounding boxes del DOM con CSS real e imagen propia. |
| Los seis banners en carrusel real y móvil físico | **PENDIENTE** | Se inspeccionaron las seis dimensiones y una muestra visual. |
| Regresión Node existente y nueva | **15/15 APROBADAS** | `node --test tests/control-a.node.test.js tests/checkpoint-a2.node.test.js`. |
| Playwright con HTML y JS reales | **7/7 APROBADAS CON API SIMULADA** | `python -m unittest discover ...`. |
| PostgreSQL, Prisma, login Docker real | **NO EJECUTADO** | Motor/container no disponibles. |
| ZIP sin `.env`, bases, `node_modules`, cachés, QA | **VERIFICADO** | Inspección del contenido antes de entrega. |
| Checkpoints B y C sin tocar | **CUMPLIDO** | No hay cambios de responsive general ni predicción. |
