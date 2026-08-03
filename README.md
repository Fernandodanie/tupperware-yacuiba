# TupperWare Yacuiba

Plataforma web para la distribuidora de productos Tupperware en Yacuiba, Bolivia. Incluye catálogo público con carrusel de banners, sistema de productos por categorías, filtros dinámicos, cuentas de cliente (registro, login, perfil, direcciones, favoritos), gestión completa de pedidos (creación, seguimiento, cancelación, historial), cupones de descuento, contenido institucional (Sobre Nosotros, FAQ, Contacto), reportes de ventas, auditoría de acceso admin, y panel de administración completo.

## 🛠️ Stack tecnológico

- **Frontend:** HTML / CSS / JavaScript vanilla (sin frameworks — se evaluó Vue 3 en Sprint 4 y se descartó, ver "Decisiones de arquitectura")
- **Backend:** Node.js + Express 5
- **Base de datos:** SQLite (vía Prisma ORM v4)
- **Autenticación:** JWT + bcrypt (admin y clientes)
- **Subida de archivos:** Multer
- **Testing:** Jest + Supertest (con store in-memory para no tocar la base de datos real)

## 📋 Requisitos previos

### Node.js v20 o superior
```bash
node --version
npm --version
```
Descarga: https://nodejs.org/ (versión **LTS**)

⚠️ **OneDrive:** si tu carpeta está sincronizada con OneDrive, vas a tener errores `EPERM` al instalar dependencias. **Cloná el proyecto fuera de OneDrive.**

---

## 🚀 Instalación y levantamiento del proyecto (checklist completo)

### 1. Clonar el repositorio
```bash
git clone <url-del-repositorio>
cd tupperware-yacuiba
```

### 2. Instalar dependencias
```bash
npm install
```

### 3. Configurar variables de entorno
```bash
Copy-Item .env.example .env   # Windows PowerShell
cp .env.example .env          # Mac/Linux
```
```env
DATABASE_URL="file:./prisma/dev.db"
JWT_SECRET="tu-clave-secreta-aleatoria-minimo-32-caracteres"
PORT=3000
```

🚨 **Crítico:** `server.js`/`app.js` DEBEN cargar `dotenv` al arrancar (`require('dotenv').config()`). Sin esto, `JWT_SECRET` no está disponible y la autenticación falla silenciosamente en endpoints protegidos (pasó en Sprint 5 con la cancelación de pedidos).

⚠️ **`DATABASE_URL` debe ser `file:./prisma/dev.db` exactamente.** Hubo un incidente donde se generó accidentalmente una carpeta `prisma/prisma/` con un `dev.db` duplicado, lo que causó verificaciones confusas (datos que parecían no coincidir entre lo que mostraba el navegador y lo que devolvían los scripts). Ver `prisma/README.md` para el detalle completo y cómo confirmar cuál archivo usa el servidor en runtime (`PRAGMA database_list` desde el cliente Prisma es la forma más confiable).

### 4. Generar cliente de Prisma
```bash
npx prisma generate
```

### 5. Crear la base de datos y aplicar migraciones
```bash
npx prisma migrate dev
```
Si la base ya existe pero le faltan migraciones (pasó varias veces):
```bash
npx prisma migrate deploy
```

### 6. Cargar datos iniciales
```bash
npm run seed
```
Note: The seed script requires a password for creating an initial admin. Set `SEED_ADMIN_PASSWORD` in your environment before running the seed. Do NOT commit plaintext credentials into the repository.

🚨 **NUNCA corras `npm run seed` en una base con datos reales** — hace `deleteMany()` sobre usuarios y categorías.

---

## ▶️ Ejecutar el proyecto

```bash
npm run dev      # desarrollo, auto-reinicio
npm start        # producción
```

| URL | Descripción |
|---|---|
| http://localhost:3000 | Catálogo público (con favoritos) |
| http://localhost:3000/contacto.html | Formulario de contacto (envío por WhatsApp) |
| http://localhost:3000/sobrenosotros.html | Sección institucional Sobre Nosotros |
| http://localhost:3000/faq.html | Preguntas frecuentes (acordeón) |
| http://localhost:3000/producto.html?id=... | Detalle de un producto |
| http://localhost:3000/login.html | Login **admin** |
| http://localhost:3000/cliente-login.html | Login **cliente** |
| http://localhost:3000/registro.html | Registro de clientes |
| http://localhost:3000/perfil.html | Perfil (datos + direcciones + favoritos) |
| http://localhost:3000/mis-pedidos.html | Pedidos activos + historial (con polling) |
| http://localhost:3000/admin/dashboard.html | Panel admin (banners/categorías) |
| http://localhost:3000/admin/productos.html | Panel admin (productos) |
| http://localhost:3000/admin/pedidos.html | Panel admin (gestión de pedidos) |
| http://localhost:3000/admin/cupones.html | Panel admin (cupones de descuento) |
| http://localhost:3000/admin/reportes.html | Panel admin (reportes de ventas + exportación) |
| http://localhost:3000/admin/logs.html | Panel admin (auditoría de acceso) |

### Detener el servidor
`Ctrl + C`

---

## 🧪 Testing

```bash
npm test
```

Store en memoria (`NODE_ENV=test`), nunca toca `prisma/dev.db`.

Suites actuales (10 suites, 86 tests):
- `auth.test.js` — registro, login, logout
- `usuarios.test.js` — GET/PUT de perfil
- `direcciones.test.js` — CRUD + límite de 3 + aislamiento
- `pedidos.test.js` — creación, listado, "mis pedidos", historial, cambio de estado, cancelación con restauración de stock
- `favoritos.test.js` — agregar/quitar, unicidad, aislamiento entre usuarios
- `cupones.test.js` — crear, código duplicado, vigencia, expiración, agotamiento, cálculo de descuento
- `faq.test.js` — GET público (solo visibles, orden correcto), CRUD admin
- `reportes.test.js` — ventas totales, pedidos por mes, top productos, filtros de fecha/categoría, exportación PDF/Excel
- `auditoria.test.js` — registro de acciones (crear/editar/eliminar en Producto, Banner, Cupón, FAQ, SobreNosotros, Pedido), login fallido/exitoso, filtros por tipo de acción y fecha, sanitización de datos sensibles

🚨 **Regla del proyecto — verificación manual obligatoria:** los tests en verde NO garantizan que algo funcione en el navegador real. A lo largo de los Sprints 5, 6 y 7 hubo múltiples casos de "100% tests pasando, funcionalidad rota en producción" (ID `NaN` en pedidos, `.env` no cargado, campo no destructurado causando `ReferenceError`, tabla faltante por migración no aplicada en la base real, rutas de edición ejecutando la lógica equivocada — ver "Bugs encontrados y corregidos"). **Ninguna historia se cierra solo con `npm test` en verde — siempre hace falta probarla a mano en el navegador**, idealmente con números/datos concretos verificables (no solo "funcionó").

---

## 📁 Estructura del proyecto

```
tupperware-yacuiba/
├── prisma/
│   ├── schema.prisma        # Usuario, Categoria, Banner, Producto, Foto, Direccion,
│   │                         # Pedido, ItemPedido, Favorito, Cupon, Pregunta,
│   │                         # SobreNosotros, LogAuditoria
│   ├── seed.js
│   ├── migrations/
│   ├── dev.db                # NUNCA se sube a git — ES LA BASE REAL usada por el servidor
│   └── README.md             # Explica cuál dev.db es el real (evitar duplicados)
│
├── public/
│   ├── index.html             # Catálogo + header unificado + favoritos + carrito/checkout
│   ├── contacto.html           # Formulario de contacto (envío por WhatsApp, wa.me)
│   ├── sobrenosotros.html      # Sección institucional Sobre Nosotros
│   ├── faq.html                # Preguntas frecuentes (acordeón)
│   ├── producto.html           # Detalle de producto individual
│   ├── login.html              # Login ADMIN
│   ├── registro.html           # Registro CLIENTE
│   ├── cliente-login.html      # Login CLIENTE
│   ├── perfil.html             # Perfil + Mis Direcciones + Mis Favoritos
│   ├── mis-pedidos.html        # Pedidos activos + historial, polling, cancelar
│   ├── admin/
│   │   ├── dashboard.html      # Banners y categorías
│   │   ├── productos.html      # Productos
│   │   ├── pedidos.html        # Gestión de pedidos
│   │   ├── cupones.html        # Gestión de cupones de descuento
│   │   ├── reportes.html       # Reportes de ventas + exportación PDF/Excel
│   │   └── logs.html           # Auditoría de acceso admin (solo lectura)
│   ├── css/
│   └── js/
│       ├── api.js              # api.auth.*, api.perfil.*, api.direcciones.*,
│       │                        # api.pedidos.*, api.favoritos.*, api.cupones.*,
│       │                        # api.faq.*, api.sobreNosotros.*, api.reportes.*, api.logs.*
│       ├── carrito.js           # Carrito + checkout (requiere login, soporta cupón)
│       ├── header.js            # Header público unificado: nav activo por ruta,
│       │                        # menú mobile, menú de cuenta (compartido entre
│       │                        # index, contacto, sobrenosotros, faq, producto)
│       └── animations.js
│
├── src/
│   ├── app.js                 # Debe cargar dotenv al inicio
│   ├── config/ (database.js, multer.js)
│   ├── middlewares/auth.js
│   └── modules/
│       ├── auth/
│       ├── usuarios/
│       ├── direcciones/
│       ├── pedidos/            # incluye historial, cancelación, aplicación de cupón
│       ├── favoritos/
│       ├── cupones/
│       ├── banners/
│       ├── categorias/
│       ├── productos/
│       ├── faq/                # Pregunta: CRUD admin + GET público
│       ├── sobre-nosotros/     # contenido único (id fijo), GET público + PUT admin
│       ├── reportes/           # agregaciones de ventas + exportación PDF/Excel
│       └── auditoria/          # LogAuditoria: middleware central + GET admin
│
├── docs/
│   ├── AUTH.md
│   ├── PROFILE.md
│   ├── ADDRESSES.md
│   ├── ORDERS.md               # Pedidos, estados, cancelación, stock, historial
│   ├── FAVORITES.md
│   ├── COUPONS.md
│   ├── CONTACT.md              # Formulario de contacto y armado de link wa.me
│   ├── ABOUT.md                 # Sobre Nosotros: modelo único, edición sin reinicio
│   ├── FAQ.md                   # Preguntas frecuentes: orden, visibilidad, acordeón
│   ├── REPORTS.md               # Reporte de ventas: criterio de "venta", exportación
│   ├── AUDIT.md                 # Auditoría: alcance, campos sensibles excluidos,
│   │                            # bugs encontrados durante su implementación
│   └── descartado/
│
├── backups/db/                  # NO se sube a git — incluye residuales de dev.db duplicados
├── uploads/
├── server.js                   # Debe cargar dotenv al inicio
├── package.json
├── .env / .env.example / .env.test
├── .gitignore
└── README.md
```

---

## 🎨 Sistema de diseño

**Coral** `#E8501A` · **Navy** `#1A2E4A` · **Cream** `#FDFAF6`
**Tipografías:** `Playfair Display` (títulos) + `Inter` (UI/body)
Regla: sin comentarios inline — documentación en `/docs`.

**Header público unificado (Sprint 7):** todas las páginas públicas (`index.html`, `contacto.html`, `sobrenosotros.html`, `faq.html`, `producto.html`) comparten el mismo bloque de navegación completo (¿Por qué elegirnos?, Catálogo, Contacto, Sobre Nosotros, FAQ, botón Contactar, Iniciar sesión). Antes de este ajuste, cada página tenía un subconjunto distinto de links, lo cual resultaba confuso al navegar. `js/header.js` centraliza la detección de ruta activa (vía `routeMap`, normalizando `/`, `/index.html`, hashes como `/#features` y `/#catalogo`), el menú mobile y el menú de cuenta. Se optó por HTML duplicado por página + lógica compartida en JS, en vez de fetch de un partial e inyección dinámica, por ser un proyecto 100% estático sin templating de servidor.

---

## 🔐 Sistema de autenticación

- **Admin:** `/login.html` → rol `ADMIN` → `/admin/*`
- **Cliente:** `/cliente-login.html` → rol `CLIENTE` → catálogo, perfil, pedidos, favoritos, checkout

**Hacer un pedido requiere sesión de cliente** (desde Sprint 5, no hay compra como invitado).

⚠️ Puede haber más de un usuario ADMIN en la base (se creó uno de respaldo con teléfono `0000000001` durante debugging de Sprint 5, además del original `0000000000`). Verificar con Prisma Studio cuál usar.

### Cambiar contraseña
No hay UI todavía. Usar `npx prisma studio` o actualizar puntualmente con bcrypt.

---

## 🗄️ Estructura de base de datos

### Usuario
```
id, nombre, telefono (único), password (hash), rol (ADMIN|CLIENTE), createdAt, updatedAt
```

### Direccion
```
id, usuarioId (FK), alias, calle, referencia, zona, createdAt, updatedAt
```
Máximo 3 por usuario.

### Favorito
```
id, usuarioId (FK), productoId (FK), createdAt
```
Único compuesto (usuarioId + productoId) — no se puede duplicar.

### Cupon
```
id, codigo (único, case-insensitive), porcentaje, fechaExpiracion, activo,
usosMaximos (opcional, null = ilimitado), usosActuales, createdAt, updatedAt
```

### Pedido
```
id, usuarioId (FK, obligatorio), nombreCliente, telefono, direccion (snapshot texto),
direccionId (FK, opcional), cuponId (FK, opcional), subtotal, descuentoAplicado,
total, estado, creadoEn, actualizadoEn
```
**Estados:** `NUEVO` → `EN_PROCESO` → `ENVIADO` → `ENTREGADO` (secuencial, sin saltos). `CANCELADO` posible desde `NUEVO`/`EN_PROCESO` (cliente dueño o admin), restaura stock automáticamente.

`subtotal` = suma de items antes de descuento. `descuentoAplicado` = monto restado por cupón (0 si no se usó). `total` = subtotal − descuentoAplicado.

### ItemPedido
```
id, pedidoId (FK), productoId (FK), productoNombre (snapshot), cantidad, precioUnitario, subtotal
```

### Pregunta (Sprint 7 — FAQ)
```
id, pregunta, respuesta, orden (Int), visible (Boolean, default true), createdAt, updatedAt
```
El público solo ve las `visible=true`, ordenadas por `orden`. El admin ve todas, incluidas las ocultas.

### SobreNosotros (Sprint 7)
```
id (fijo, siempre 1 — es contenido único del sitio, no una lista), texto, imagenUrl (opcional), actualizadoEn
```

### LogAuditoria (Sprint 7)
```
id, usuarioId (FK), accion (String, ej. "CREAR_PRODUCTO", "LOGIN_FALLIDO"),
entidad (String), entidadId (Int, opcional), detalle (String, opcional, sin datos sensibles), fechaHora
```
Solo lectura desde el panel admin. Middleware central sanitiza cualquier campo que contenga `password`, `token`, `authorization`, `jwt`, `secret` o `hash` (redacción recursiva, incluida detección de tokens tipo Bearer/JWT en strings).

### Categoria / Banner / Producto / Foto
(sin cambios de modelo respecto a versiones anteriores)

---

## 📡 Endpoints principales de la API

### Autenticación (`/api/auth`)
`POST /registro` · `POST /login` · `POST /logout`

### Usuarios (`/api/usuarios`) — JWT
`GET /me` · `PUT /me`

### Direcciones (`/api/direcciones`) — JWT
`GET /` · `POST /` · `PUT /:id` · `DELETE /:id`

### Favoritos (`/api/favoritos`) — JWT
- `GET /` — lista favoritos del usuario con datos completos del producto
- `POST /` — agregar (body: `productoId`)
- `DELETE /:productoId` — quitar

### Pedidos (`/api/pedidos`) — JWT
- `POST /` — crear (usuarioId del token, valida y calcula cupón si se manda código)
- `GET /` — listado completo (**admin**)
- `GET /mios` — pedidos del cliente logueado (activos + historial)
- `GET /:id` — detalle
- `PATCH /:id/estado` — cambiar estado (**admin**, transiciones secuenciales)
- `PATCH /:id/cancelar` — cancelar (dueño o admin, restaura stock)

### Cupones (`/api/cupones`) — JWT
- CRUD admin: `GET/POST/PUT/DELETE`
- `POST /validar` — valida un código (cliente), devuelve porcentaje si es válido

### FAQ (Sprint 7)
- `GET /api/faq` — público, solo `visible=true`, ordenadas por `orden`
- CRUD admin: `GET/POST/PUT/DELETE /api/admin/faq`

### Sobre Nosotros (Sprint 7)
- `GET /api/sobre-nosotros` — público, sin auth
- `PUT /api/sobre-nosotros` — admin only, con Multer para imagen (mismo patrón que banners/productos)

### Reportes de Ventas (Sprint 7) — admin only
- `GET /api/admin/reportes/ventas` — ventas totales, pedidos por mes, top productos, filtros `?desde=&hasta=&categoriaId=`. Solo cuenta pedidos `ENTREGADO`.
- `GET /api/admin/reportes/ventas/exportar?formato=pdf|excel` — mismos datos y filtros, exportados a archivo

### Auditoría (Sprint 7) — admin only, solo lectura
- `GET /api/admin/logs` — filtros opcionales `?tipoAccion=&desde=&hasta=`

### Banners / Categorías / Productos
Sin cambios.

---

## 🛒 Carrito y checkout

Requiere sesión de cliente. Precarga nombre/teléfono del perfil, ofrece selector de direcciones guardadas. Permite ingresar un código de cupón opcional — el frontend muestra el descuento estimado, pero **el backend siempre recalcula y valida el total real en `POST /api/pedidos`**, nunca confía en un total mandado por el cliente. Al confirmar: se persiste el pedido, se descuenta stock, se incrementa `usosActuales` del cupón si se usó, y luego se arma el mensaje de WhatsApp.

---

## 📦 Pedidos, historial y favoritos

- **`/mis-pedidos.html`:** separa visualmente "Pedidos activos" (NUEVO/EN_PROCESO/ENVIADO, con polling cada ~20s) de "Historial" (ENTREGADO/CANCELADO). Cada pedido es expandible con detalle completo (productos, precios, dirección, fechas de creación/actualización).
- **Favoritos:** ícono de corazón en cada producto del catálogo (toggle), sección "Mis Favoritos" en el perfil, sincronizados entre ambas vistas, persisten entre sesiones. Sin sesión activa, el click invita a loguearse.
- **Cancelación:** restaura stock automáticamente, verificado con aritmética real (ej. 6 → 3 al pedir, 3 → 6 al cancelar).

---

## 🎟️ Cupones de descuento

Panel admin en `/admin/cupones.html` (página separada, con link en la navegación). CRUD completo con validaciones: código único (case-insensitive), porcentaje 1-100, fecha de expiración no puede ser pasada al crear. `POST /api/cupones/validar` verifica vigencia, expiración y límite de usos antes de aplicar. Verificado con aritmética real: ej. subtotal 100 − 20% = descuentoAplicado 20 → total 80, confirmado en la API, en la base de datos directamente, y con `usosActuales` incrementado correctamente.

---

## ❓ Preguntas Frecuentes (Sprint 7)

Sección pública en formato acordeón (`/faq.html`), cargada dinámicamente desde `GET /api/faq`. Solo se muestran las preguntas con `visible=true`, en el orden definido por el campo `orden`. Panel admin con CRUD completo, control de orden y toggle de visibilidad. Verificado con datos reales: 3 preguntas de prueba con distinto orden, una marcada no visible — el público mostró solo 2 en el orden correcto, y el reordenamiento entre preguntas visibles se reflejó correctamente al consultar de nuevo el endpoint público.

## ℹ️ Sobre Nosotros (Sprint 7)

Contenido institucional único (texto + imagen), editable desde el panel admin sin necesidad de reiniciar el servidor — se carga dinámicamente vía fetch en la vista pública.

## 📊 Reportes de Ventas (Sprint 7)

Dashboard admin (`/admin/reportes.html`) con ventas totales, cantidad de pedidos, ticket promedio, tendencia mensual y top de productos más vendidos. Criterio de "venta": solo pedidos en estado `ENTREGADO` (no cuenta `CANCELADO` ni pedidos en curso). Soporta filtros por rango de fechas y categoría, y exportación a PDF y Excel respetando esos mismos filtros. Verificado con datos reales de pedidos de prueba (Bs. 100 + 150 + 175 = Bs. 425 total, ticket promedio Bs. 141.67), confirmado igual en el dashboard y en los archivos exportados.

## 🔍 Auditoría de Acceso Admin (Sprint 7)

Panel de solo lectura (`/admin/logs.html`) con registro de acciones administrativas: login (exitoso y fallido), y creación/edición/eliminación sobre Producto, Banner, Categoría, Cupón, FAQ, Pedido (cambio de estado y cancelación) y Sobre Nosotros. Middleware central sanitiza campos sensibles (contraseñas, tokens JWT, secrets) antes de persistir cualquier log, con redacción recursiva en objetos anidados. Filtros disponibles por tipo de acción y rango de fechas.

---

## 💡 Historias completadas

### Sprint 4
- **TW-U01** — Registro e Inicio de Sesión — 5 pts ✅
- **TW-U02** — Perfil del Cliente — 2 pts ✅
- **TW-U03** — Direcciones de Entrega — 3 pts ✅

### Sprint 5 — Gestión integral de pedidos
- **TW-A05** — Panel de Gestión de Pedidos (admin) — 5 pts ✅
- **TW-P02** — Seguimiento de Pedido (cliente, polling) — 5 pts ✅
- **TW-P04** — Cancelar Pedido (restaura stock) — 3 pts ✅
- Decisión de negocio: se eliminó la compra como invitado

### Sprint 6 — Experiencia post-compra
- **TW-P03** — Historial de Compras — 3 pts ✅ (integrado en `/mis-pedidos.html`, no página aparte)
- **TW-C04** — Lista de Favoritos — 3 pts ✅
- **TW-A08** — Gestión de Cupones de Descuento — 3 pts ✅

### Sprint 7 — Contenido institucional, soporte al cliente, reportes y auditoría (cierre del producto)
- **TW-A06** — Reporte de Ventas — 5 pts ✅ (dashboard + filtros + exportación PDF/Excel)
- **TW-K02** — Formulario de Contacto — 2 pts ✅ (envío directo por WhatsApp, sin backend nuevo)
- **TW-K03** — Sección Sobre Nosotros — 2 pts ✅ (contenido único, editable sin reiniciar servidor)
- **TW-K04** — Preguntas Frecuentes — 2 pts ✅ (acordeón público + CRUD admin con orden y visibilidad)
- **TW-K05** — Auditoría de Acceso Admin — 3 pts ✅ (registro de acciones, sanitización de datos sensibles)
- Ajuste adicional: header público unificado entre todas las páginas (index, contacto, sobrenosotros, faq, producto)

---

## 🐛 Bugs encontrados y corregidos durante el desarrollo

Estos bugs se descubrieron durante el trabajo del Sprint 7 y valen la pena quedar documentados porque no fueron detectados por los tests automatizados en su momento — solo aparecieron con verificación manual real:

- **Cupones (arrastrado desde Sprint 6, TW-A08):** las rutas de editar y eliminar cupón ejecutaban por error la misma lógica de consumo/validación que usa `POST /api/cupones/validar`, incrementando `usosActuales` en vez de editar o eliminar el registro. No se encontró evidencia de que esto afectara datos reales fuera de pruebas, pero el bug estuvo presente desde que se creó el CRUD de cupones. Corregido en Sprint 7 conectando las rutas a la lógica de negocio real.
- **Banner:** la ruta de edición (`PUT /api/banner/:id`) ejecutaba `reordenarBanners` en vez de una actualización real de los campos del banner (`imagenUrl`, `activo`). Es decir, nunca existió una forma real de editar un banner desde que se creó el módulo — solo se podía reordenar. Corregido agregando una función de actualización real y separando claramente "editar" de "reordenar" como operaciones distintas. También se corrigió un bug de re-render en el panel admin: el guardado persistía bien en la base, pero el DOM no reflejaba el cambio hasta recargar la página manualmente.

**Lección para futuros sprints:** ambos bugs pasaron desapercibidos con tests en verde porque los tests probaban que la ruta respondía y generaba un log, no que la operación de negocio esperada ocurriera realmente. Ver la regla de verificación manual obligatoria más arriba.

---

## 🧭 Decisiones de arquitectura (contexto para futuras sesiones)

- **Se evaluó y descartó Vue 3** en Sprint 4. Frontend 100% vanilla JS.
- **`prisma/dev.db` NUNCA se sube a git.** Ya causó una desincronización entre dos máquinas de trabajo (Sprint 4) y una confusión de verificación por una carpeta `prisma/prisma/` duplicada (Sprint 6, ver `prisma/README.md`). **Ante cualquier duda sobre qué base está usando el servidor, confirmar con `PRAGMA database_list` desde el cliente Prisma en runtime — nunca asumir la ruta.**
- **Los tests usan store in-memory**, nunca tocan `dev.db` directamente.
- **Comprar requiere cuenta de cliente** desde Sprint 5. `Pedido.usuarioId` es obligatorio.
- **Sin sistema de notificaciones real** (email/push) para cambios de estado o cancelaciones — quedó como TODO simple. Evaluar en un sprint futuro si se necesita.
- **Multi-máquina:** no hay base de datos compartida remota.
- **Verificación manual obligatoria, con datos concretos:** ninguna historia se cierra solo con tests en verde. Los Sprints 5, 6 y 7 mostraron varias veces que "tests pasando" no significa "funciona en el navegador real" — incluidos los dos bugs de Cupones y Banner documentados arriba, que pasaron tests automatizados sin problema. Pedir siempre números/evidencia específica (ej. stock antes/después, montos exactos de descuento, valores concretos antes/después de un PUT), no solo confirmaciones genéricas tipo "se verificó correctamente".
- **Header público unificado (Sprint 7):** HTML duplicado por página + lógica de ruta activa centralizada en `js/header.js`, en vez de fetch de un partial e inyección dinámica — decisión tomada por ser un proyecto 100% estático sin templating de servidor.
- **SobreNosotros usa un registro único con id fijo** (siempre `1`), en vez de una tabla de múltiples entradas, porque es contenido único del sitio.
- **Puede haber datos de prueba residuales** en la base (usuarios, pedidos, cupones, preguntas de FAQ de testing) — el proyecto sigue en modo de pruebas, no producción real. Antes de lanzar con datos reales del negocio, hacer una limpieza general.

---

## 🛠️ Solución de problemas conocidos

### ❌ "El puerto 3000 está ocupado"
```bash
netstat -ano | findstr :3000
taskkill /PID <PID> /F
```

### ❌ EPERM al instalar dependencias o generar Prisma
Carpeta sincronizada por OneDrive. Mover el proyecto fuera de OneDrive.

### ❌ Error 500 en endpoints después de clonar en máquina nueva
```bash
npx prisma migrate deploy
```

### ❌ "Credenciales incorrectas" con el admin por defecto
Verificar con Prisma Studio si existe un usuario ADMIN (puede haber más de uno). No correr el seed si ya hay datos reales.

### ❌ Un endpoint protegido por JWT falla sin motivo claro
Revisar si `.env` se está cargando (`dotenv.config()` al inicio de `server.js`/`app.js`).

### ❌ Error "Argument id: Got invalid value NaN"
Un ID se está leyendo mal (parámetro undefined, o confundiendo IDs de distintos recursos). Revisar el parseo antes de pasarlo a Prisma.

### ❌ Los datos no coinciden entre lo que ves en el navegador y lo que confirma un script/reporte
Puede haber más de un archivo `dev.db` en el proyecto (ver `prisma/README.md`). Confirmar con `PRAGMA database_list` desde el cliente Prisma cuál es el que realmente usa el servidor en ejecución antes de confiar en cualquier verificación.

### ❌ Un test pasa pero la funcionalidad no se ve reflejada en el navegador
Revisar si el test realmente ejercita la operación de negocio esperada, o si solo verifica que la ruta responde/genera un log (ver "Bugs encontrados y corregidos" — pasó con Cupones y con Banner en Sprint 7). Siempre confirmar con datos concretos en el navegador real antes de cerrar una historia.

---

## 📞 Contacto y soporte

Para reportar errores o sugerencias, contacta con el equipo de desarrollo.

---

**Última actualización:** Agosto 2026 — Sprint 7 completo
**Versión:** 1.4.0