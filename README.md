# TupperWare Yacuiba

Plataforma web para la distribuidora de productos Tupperware en Yacuiba, Bolivia. Incluye catálogo público con carrusel de banners, sistema de productos por categorías, filtros dinámicos, cuentas de cliente (registro, login, perfil, direcciones de entrega), gestión completa de pedidos (creación, seguimiento, cancelación) y panel de administración completo.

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

Si no lo tienes, descárgalo aquí: https://nodejs.org/ (elige la versión **LTS** recomendada)

⚠️ **Importante — OneDrive:** si tu carpeta de proyectos está sincronizada con OneDrive (ej. `OneDrive\Documentos\GitHub\...`), vas a tener errores tipo `EPERM: operation not permitted` al instalar dependencias o generar Prisma. **Recomendación: cloná el proyecto fuera de OneDrive**, por ejemplo en `C:\proyectos\tupperware-yacuiba`.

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

Abre `.env` y completa:
```env
DATABASE_URL="file:./prisma/dev.db"
JWT_SECRET="tu-clave-secreta-aleatoria-minimo-32-caracteres"
PORT=3000
```

> ⚠️ `.env` NO se sube al repositorio.

🚨 **Crítico:** el servidor DEBE cargar `dotenv` al arrancar (`require('dotenv').config()` en `server.js`/`app.js`) para que `JWT_SECRET` y `DATABASE_URL` estén disponibles. Hubo un incidente en Sprint 5 donde esto faltaba y causaba que la autenticación fallara silenciosamente en endpoints protegidos (ej. cancelar pedido devolvía error sin motivo aparente). Si algo con JWT falla sin razón clara, **lo primero a revisar es si `.env` se está cargando de verdad**.

### 4. Generar cliente de Prisma
```bash
npx prisma generate
```

### 5. Crear la base de datos y aplicar migraciones
```bash
npx prisma migrate dev
```

⚠️ Si clonás en una máquina con una base de datos previa que no tiene todas las migraciones (pasó con `Usuario`, `Direccion` y `Pedido`/`ItemPedido`):
```bash
npx prisma migrate deploy
```

### 6. Cargar datos iniciales (usuario admin, categorías)
```bash
npm run seed
```

**Credenciales por defecto (solo en base de datos NUEVA/vacía):**
- **Teléfono:** `0000000000`
- **Contraseña:** `Admin123!`

🚨 **NUNCA corras `npm run seed` en una base de datos con datos reales** — hace `deleteMany()` sobre usuarios y categorías antes de recrearlos.

---

## ▶️ Ejecutar el proyecto

```bash
npm run dev      # modo desarrollo, auto-reinicio
npm start        # modo producción
```

| URL | Descripción |
|---|---|
| http://localhost:3000 | Catálogo público |
| http://localhost:3000/login.html | Login de **admin** |
| http://localhost:3000/cliente-login.html | Login de **clientes** |
| http://localhost:3000/registro.html | Registro de clientes nuevos |
| http://localhost:3000/perfil.html | Perfil del cliente (datos + direcciones) |
| http://localhost:3000/mis-pedidos.html | Pedidos del cliente logueado, con seguimiento en vivo |
| http://localhost:3000/admin/dashboard.html | Panel admin (banners/categorías) |
| http://localhost:3000/admin/productos.html | Panel admin (productos) |
| http://localhost:3000/admin/pedidos.html | Panel admin (gestión de pedidos) |

### Detener el servidor
`Ctrl + C` en la terminal.

---

## 🧪 Testing

```bash
npm test
```

Los tests usan un **store en memoria** (`NODE_ENV=test`) para no tocar nunca `prisma/dev.db`.

Suites actuales:
- `auth.test.js` — registro, login, logout
- `usuarios.test.js` — GET/PUT de perfil
- `direcciones.test.js` — CRUD de direcciones + límite de 3 + aislamiento
- `pedidos.test.js` — creación, listado (admin y "mis pedidos"), cambio de estado con transiciones válidas, cancelación con restauración de stock, aislamiento entre usuarios

⚠️ **Lección aprendida en Sprint 5:** los tests automatizados pasando no garantiza que el flujo funcione en el navegador real. Hubo al menos dos casos donde `npm test` daba 100% verde pero la UI real fallaba (un `NaN` en un ID de pedido, y la carga de `.env` faltante). **Toda historia debe verificarse manualmente en el navegador antes de darse por cerrada**, no solo con tests.

---

## 📁 Estructura del proyecto

```
tupperware-yacuiba/
├── prisma/
│   ├── schema.prisma       # Usuario, Categoria, Banner, Producto, Foto, Direccion, Pedido, ItemPedido
│   ├── seed.js
│   ├── migrations/          # Versionado en git
│   └── dev.db               # NUNCA se sube a git
│
├── public/
│   ├── index.html            # Catálogo + header dinámico + carrito con checkout
│   ├── login.html             # Login ADMIN
│   ├── registro.html          # Registro CLIENTE
│   ├── cliente-login.html     # Login CLIENTE
│   ├── perfil.html            # Perfil + Mis Direcciones
│   ├── mis-pedidos.html       # Pedidos del cliente, con polling + botón cancelar
│   ├── admin/
│   │   ├── dashboard.html     # Banners y categorías
│   │   ├── productos.html     # Productos
│   │   └── pedidos.html       # Gestión de pedidos (cambiar estado, cancelar)
│   ├── css/
│   └── js/
│       ├── api.js             # api.auth.*, api.perfil.*, api.direcciones.*, api.pedidos.*
│       ├── carrito.js          # Carrito + checkout (requiere login desde Sprint 5)
│       └── animations.js
│
├── src/
│   ├── app.js                # Debe cargar dotenv al inicio
│   ├── config/ (database.js, multer.js)
│   ├── middlewares/auth.js   # Verificación JWT
│   └── modules/
│       ├── auth/
│       ├── usuarios/
│       ├── direcciones/
│       ├── pedidos/           # routes/controller/service — creación, listado, estado, cancelación
│       ├── banners/
│       ├── categorias/
│       └── productos/
│
├── docs/
│   ├── AUTH.md
│   ├── PROFILE.md
│   ├── ADDRESSES.md
│   ├── ORDERS.md              # Pedidos, estados, cancelación, restauración de stock
│   └── descartado/
│
├── backups/db/                 # NO se sube a git
├── uploads/
├── server.js                  # Debe cargar dotenv al inicio
├── package.json
├── .env / .env.example / .env.test
├── .gitignore
└── README.md
```

---

## 🎨 Sistema de diseño

**Coral** `#E8501A` (primario) · **Navy** `#1A2E4A` (fondos oscuros) · **Cream** `#FDFAF6` (fondo general)
**Tipografías:** `Playfair Display` (títulos) + `Inter` (UI/body)

Regla del proyecto: **sin comentarios inline** explicando lógica — documentación en `/docs`.

---

## 🔐 Sistema de autenticación

Dos flujos de login separados sobre el mismo backend JWT:
- **Admin:** `/login.html` → rol `ADMIN` → `/admin/*`
- **Cliente:** `/cliente-login.html` → rol `CLIENTE` → catálogo con sesión, perfil, pedidos, checkout

El JWT incluye `id`, `nombre`, `rol`. El header cambia dinámicamente según haya o no sesión de cliente activa.

**Desde Sprint 5: hacer un pedido requiere estar logueado como cliente.** Ya no se puede comprar como invitado — el carrito bloquea el checkout y redirige a login/registro si no hay sesión.

### Cambiar la contraseña de un usuario existente
No hay UI todavía. Usar Prisma Studio (`npx prisma studio`) o pedirle a tu asistente de código que la actualice puntualmente con bcrypt.

⚠️ Puede haber más de un usuario ADMIN en la base (se creó uno de respaldo con teléfono `0000000001` durante debugging de Sprint 5, además del original `0000000000`). Verificar con Prisma Studio cuál usar, o limpiar duplicados si corresponde.

---

## 🗄️ Estructura de base de datos

### Usuario
```
id, nombre, telefono (único), password (hash bcrypt), rol (ADMIN|CLIENTE), createdAt, updatedAt
```

### Direccion
```
id, usuarioId (FK → Usuario), alias, calle, referencia, zona, createdAt, updatedAt
```
Máximo 3 por usuario (validado en backend).

### Pedido
```
id, usuarioId (FK → Usuario, obligatorio), nombreCliente, telefono, direccion (texto snapshot),
direccionId (FK → Direccion, opcional), total, estado, creadoEn, actualizadoEn
```
**Estados válidos:** `NUEVO` → `EN_PROCESO` → `ENVIADO` → `ENTREGADO` (transiciones secuenciales, no se puede saltar pasos). `CANCELADO` es posible desde `NUEVO` o `EN_PROCESO` (por cliente o admin), no desde `ENVIADO`/`ENTREGADO`.

### ItemPedido
```
id, pedidoId (FK), productoId (FK), productoNombre (snapshot), cantidad, precioUnitario, subtotal
```

### Categoria / Banner / Producto / Foto
(sin cambios respecto a versiones anteriores del proyecto)

---

## 📡 Endpoints principales de la API

### Autenticación (`/api/auth`)
- `POST /registro` · `POST /login` · `POST /logout`

### Usuarios (`/api/usuarios`) — JWT
- `GET /me` · `PUT /me`

### Direcciones (`/api/direcciones`) — JWT
- `GET /` · `POST /` · `PUT /:id` · `DELETE /:id`

### Pedidos (`/api/pedidos`) — JWT
- `POST /` — Crear pedido (requiere sesión de cliente; `usuarioId` se toma del token, no del body)
- `GET /` — Listado completo (**admin only**)
- `GET /mios` — Pedidos del cliente logueado (filtrado por su propio `usuarioId`)
- `GET /:id` — Detalle de un pedido
- `PATCH /:id/estado` — Cambiar estado (**admin only**, respeta transiciones secuenciales)
- `PATCH /:id/cancelar` — Cancelar (cliente dueño del pedido, o admin; solo desde `NUEVO`/`EN_PROCESO`; restaura stock automáticamente)

### Banners / Categorías / Productos
Sin cambios — ver código en `/src/modules`.

---

## 🛒 Carrito y checkout

Desde Sprint 5, **el checkout requiere sesión de cliente activa** — ya no se puede comprar como invitado. Si no hay sesión, el botón de confirmar queda deshabilitado con mensaje invitando a loguearse/registrarse.

Con sesión activa: se precargan nombre y teléfono desde el perfil, y se ofrece un selector con las direcciones guardadas (con opción de escribir una dirección puntual distinta). Al confirmar, el pedido se persiste primero en la base de datos (`POST /api/pedidos`) y luego se arma el mensaje de WhatsApp.

---

## 📦 Seguimiento y gestión de pedidos (Sprint 5)

- **Cliente (`/mis-pedidos.html`):** ve sus propios pedidos con estado, productos, dirección y total. La vista hace **polling cada ~20 segundos** para reflejar cambios de estado hechos por el admin sin necesidad de recargar. Incluye indicador de "última actualización". Tiene botón "Cancelar pedido", visible solo si el estado es `NUEVO` o `EN_PROCESO`.
- **Admin (`/admin/pedidos.html`):** ve todos los pedidos, con filtro por estado. Puede cambiar el estado (respetando transiciones secuenciales) y cancelar pedidos elegibles.
- **Cancelación:** restaura automáticamente el stock de cada producto del pedido cancelado. Verificado manualmente: stock baja al crear el pedido y vuelve exactamente al valor original al cancelar.

---

## 💡 Historias completadas

### Sprint 4
- **TW-U01** — Registro e Inicio de Sesión (cliente) — 5 pts ✅
- **TW-U02** — Perfil del Cliente — 2 pts ✅
- **TW-U03** — Direcciones de Entrega — 3 pts ✅
- Mejora: precarga de datos de sesión en el checkout

### Sprint 5 — Gestión integral de pedidos
- **TW-A05** — Panel de Gestión de Pedidos (admin) — 5 pts ✅
- **TW-P02** — Seguimiento de Pedido (cliente, con polling en vivo) — 5 pts ✅
- **TW-P04** — Cancelar Pedido (con restauración de stock) — 3 pts ✅
- Decisión de negocio: se eliminó la compra como invitado, ahora requiere cuenta

---

## 🧭 Decisiones de arquitectura (contexto para futuras sesiones)

- **Se evaluó y descartó Vue 3** en Sprint 4. El frontend sigue siendo 100% vanilla JS.
- **`prisma/dev.db` y `prisma/test.db` NUNCA se suben a git** — ya causó una vez que los datos se mezclaran entre dos máquinas de trabajo. Cada entorno genera su propia base local.
- **Los tests usan un store in-memory**, nunca tocan `dev.db` directamente.
- **Decisión de Sprint 5: comprar requiere cuenta de cliente.** Ya no hay checkout como invitado. `Pedido.usuarioId` es obligatorio (no nullable) — si en algún momento se quisiera reintroducir compra sin cuenta, hay que revisar esa restricción del schema.
- **El modelo `Pedido` no tiene aún notificaciones reales al cliente/admin en cambios de estado** — quedó como TODO simple (log), no hay sistema de notificaciones push implementado. Si se requiere en un sprint futuro, evaluar (email, WhatsApp Business API, notificaciones en la propia web).
- **Multi-máquina:** no hay base de datos compartida remota. Los datos no se sincronizan automáticamente entre dispositivos.
- **Verificación manual obligatoria:** en Sprint 5 hubo más de un caso de "tests en verde, funcionalidad rota en el navegador real" (bug de `NaN` en ID de pedido, falta de carga de `.env`). Regla del proyecto: ninguna historia se da por cerrada solo con tests pasando — siempre hace falta probarla a mano en el navegador antes de confirmar.

---

## 🛠️ Solución de problemas conocidos

### ❌ "El puerto 3000 está ocupado"
```bash
netstat -ano | findstr :3000   # Windows
taskkill /PID <PID> /F
```

### ❌ EPERM al instalar dependencias o generar Prisma
Carpeta sincronizada por OneDrive. Pausar sync o mover el proyecto fuera de OneDrive.

### ❌ Error 500 en endpoints después de clonar en máquina nueva
```bash
npx prisma migrate deploy
```

### ❌ "Credenciales incorrectas" con el admin por defecto
Verificar con Prisma Studio si existe un usuario ADMIN y con qué teléfono (puede haber más de uno, ver nota arriba). No correr el seed si ya hay datos reales.

### ❌ Un endpoint protegido por JWT falla sin motivo claro (ej. cancelar pedido)
Revisar primero si `.env` se está cargando (`dotenv.config()` al inicio de `server.js`/`app.js`). Sin `JWT_SECRET` cargado, la verificación de token falla silenciosamente.

### ❌ Error tipo "Argument id: Got invalid value NaN" en algún endpoint
Suele indicar que un ID se está leyendo de un lugar incorrecto (parámetro undefined, o confundiendo el ID de usuario con el de otro recurso). Revisar el parseo del parámetro antes de pasarlo a Prisma.

---

## 📞 Contacto y soporte

Para reportar errores o sugerencias, contacta con el equipo de desarrollo.

---

**Última actualización:** Julio 2026 — Sprint 5 completo
**Versión:** 1.2.0
