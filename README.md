# TupperWare Yacuiba

Plataforma web para la distribuidora de productos Tupperware en Yacuiba, Bolivia. Incluye catálogo público con carrusel de banners, sistema de productos por categorías, filtros dinámicos, cuentas de cliente (registro, login, perfil, direcciones de entrega), y panel de administración completo para gestionar banners, categorías y productos.

## 🛠️ Stack tecnológico

- **Frontend:** HTML / CSS / JavaScript vanilla (sin frameworks — se evaluó Vue 3 en Sprint 4 y se descartó, ver nota en "Decisiones de arquitectura")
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

⚠️ **Importante — OneDrive:** si tu carpeta de proyectos está sincronizada con OneDrive (ej. `OneDrive\Documentos\GitHub\...`), vas a tener errores tipo `EPERM: operation not permitted` al instalar dependencias o generar Prisma, porque OneDrive bloquea archivos mientras los escribe `npm install`. **Recomendación: cloná el proyecto fuera de OneDrive**, por ejemplo en `C:\proyectos\tupperware-yacuiba` o similar.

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
# Windows (PowerShell)
Copy-Item .env.example .env

# Mac/Linux
cp .env.example .env
```

Abre `.env` y completa:

```env
DATABASE_URL="file:./prisma/dev.db"
JWT_SECRET="tu-clave-secreta-aleatoria-minimo-32-caracteres"
PORT=3000
```

> ⚠️ `.env` NO se sube al repositorio. Cada máquina/entorno debe crear el suyo.

### 4. Generar cliente de Prisma

```bash
npx prisma generate
```

### 5. Crear la base de datos y aplicar migraciones

```bash
npx prisma migrate dev
```

⚠️ **Si clonás en una máquina donde ya existía una base de datos previa y las migraciones no coinciden**, puede que necesites en su lugar:

```bash
npx prisma migrate deploy
```

(Esto pasó una vez: la base existía pero le faltaban tablas nuevas — como `Usuario` con campos de cliente — y causaba errores 500 al usar la app. `migrate deploy` aplica las migraciones pendientes sin generar una nueva.)

### 6. Cargar datos iniciales (usuario admin, categorías)

```bash
npm run seed
```

**Credenciales por defecto (solo en base de datos NUEVA/vacía):**
- **Usuario:** Admin Tupperware (teléfono: `0000000000`)
- **Contraseña:** `Admin123!`

🚨 **NUNCA corras `npm run seed` en una base de datos que ya tiene datos reales cargados.** El script hace `deleteMany()` sobre usuarios y categorías antes de recrearlos — te borra todo lo que ya tenías. Si necesitás un usuario admin nuevo en una base existente, creálo manualmente o pedile a tu asistente de código que lo agregue con un script puntual (no con el seed general).

---

## ▶️ Ejecutar el proyecto

```bash
npm run dev      # modo desarrollo, auto-reinicio
npm start        # modo producción
```

**El servidor estará disponible en:**

| URL | Descripción |
|---|---|
| http://localhost:3000 | Catálogo público |
| http://localhost:3000/login.html | Login de **admin** |
| http://localhost:3000/cliente-login.html | Login de **clientes** |
| http://localhost:3000/registro.html | Registro de clientes nuevos |
| http://localhost:3000/perfil.html | Perfil del cliente logueado (datos + direcciones) |
| http://localhost:3000/admin/dashboard.html | Panel de administración (banners/categorías) |
| http://localhost:3000/admin/productos.html | Panel de administración (productos) |

### Detener el servidor

`Ctrl + C` en la terminal.

---

## 🧪 Testing

```bash
npm test
```

Los tests usan un **store en memoria** (`NODE_ENV=test` activa una rama alternativa en los servicios) para no tocar nunca `prisma/dev.db`. Esto es intencional: en un incidente anterior, pruebas manuales sin esta separación dejaron usuarios de prueba mezclados con datos reales.

Suites actuales:
- `auth.test.js` — registro, login, logout de clientes
- `usuarios.test.js` — GET/PUT de perfil
- `direcciones.test.js` — CRUD de direcciones + límite de 3 + aislamiento entre usuarios

---

## 📁 Estructura del proyecto

```
tupperware-yacuiba/
├── prisma/
│   ├── schema.prisma       # Modelos: Usuario, Categoria, Banner, Producto, Foto, Direccion
│   ├── seed.js             # Datos iniciales (admin, categorías) — cuidado, ver sección seed
│   ├── migrations/         # Historial de cambios en BD (versionado en git)
│   └── dev.db              # Base de datos SQLite real (NUNCA se sube a git)
│
├── public/
│   ├── index.html          # Catálogo público con carrusel + header dinámico (invitado/cliente)
│   ├── login.html           # Login de ADMIN
│   ├── registro.html        # Registro de CLIENTE
│   ├── cliente-login.html   # Login de CLIENTE (distinto del admin)
│   ├── perfil.html          # Perfil del cliente + sección "Mis Direcciones"
│   ├── admin/
│   │   ├── dashboard.html   # Panel: banners y categorías
│   │   └── productos.html   # Panel: productos
│   ├── css/                 # main.css (design system), animations.css, home.css, admin.css
│   └── js/
│       ├── api.js           # Cliente HTTP: api.auth.*, api.perfil.*, api.direcciones.*
│       ├── carrito.js        # Carrito + checkout WhatsApp (precarga datos de sesión si hay cliente logueado)
│       └── animations.js
│
├── src/
│   ├── app.js
│   ├── config/ (database.js, multer.js)
│   ├── middlewares/auth.js  # Verificación JWT (admin y cliente)
│   └── modules/
│       ├── auth/            # registro, login, logout
│       ├── usuarios/        # perfil (GET/PUT /api/usuarios/me)
│       ├── direcciones/     # CRUD direcciones de entrega
│       ├── banners/
│       ├── categorias/
│       └── productos/
│
├── docs/
│   ├── AUTH.md              # Documentación técnica de auth
│   ├── PROFILE.md           # Documentación técnica de perfil
│   ├── ADDRESSES.md         # Documentación técnica de direcciones
│   └── descartado/          # (si existe) documentación de intentos descartados
│
├── backups/db/               # Backups puntuales de la BD (NO se sube a git)
├── uploads/                  # Imágenes subidas (banners/productos)
├── server.js
├── package.json
├── .env / .env.example / .env.test
├── .gitignore
└── README.md
```

---

## 🎨 Sistema de diseño

**Paleta Premium Cálido Minimalista:**
- **Coral** `#E8501A` — primario, botones, CTAs
- **Navy** `#1A2E4A` — fondos oscuros, textos secundarios
- **Cream** `#FDFAF6` — fondo general

**Tipografías:** `Playfair Display` (títulos) + `Inter` (UI/body)

Regla del proyecto: **no agregar comentarios inline en el código** explicando lógica — la documentación va en archivos `.md` separados (ver `/docs`).

---

## 🔐 Sistema de autenticación

Hay **dos flujos de login separados**, ambos usan el mismo backend de JWT pero páginas distintas:

- **Admin:** `/login.html` → rol `ADMIN` → accede a `/admin/*`
- **Cliente:** `/cliente-login.html` → rol `CLIENTE` → accede a catálogo con sesión, `/perfil.html`, checkout con datos precargados

El JWT incluye `id`, `nombre` y `rol`. El header del catálogo público cambia dinámicamente: muestra "Mi cuenta" si no hay sesión, o "Hola, [Nombre]" con dropdown (Mi Perfil / Cerrar sesión) si hay sesión de cliente activa.

### Cambiar la contraseña de un usuario existente

Todavía no hay UI de "cambiar contraseña" en el panel — si necesitás resetear una, pedile a tu asistente de código que la actualice directo en la base con bcrypt, o usá Prisma Studio:

```bash
npx prisma studio
```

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
Límite: máximo 3 direcciones por usuario (validado en backend, no solo en frontend).

### Categoria
```
id, nombre, descripcion, createdAt, updatedAt
```

### Banner
```
id, imagenUrl, titulo, subtitulo, orden, activo, createdAt, updatedAt
```

### Producto
```
id, nombre, precio, stock, descripcion, categoriaId, createdAt, updatedAt
```

### Foto (de productos)
```
id, url, productoId, createdAt, updatedAt
```

---

## 📡 Endpoints principales de la API

### Autenticación (`/api/auth`)
- `POST /api/auth/registro` — Registro de cliente
- `POST /api/auth/login` — Login (admin o cliente)
- `POST /api/auth/logout` — Logout

### Usuarios (`/api/usuarios`) — requiere JWT
- `GET /api/usuarios/me` — Perfil del usuario logueado (sin password)
- `PUT /api/usuarios/me` — Actualizar nombre/teléfono

### Direcciones (`/api/direcciones`) — requiere JWT
- `GET /api/direcciones` — Listar direcciones del usuario logueado
- `POST /api/direcciones` — Crear (máx. 3 por usuario)
- `PUT /api/direcciones/:id` — Actualizar (solo propias)
- `DELETE /api/direcciones/:id` — Eliminar (solo propias)

### Banners (`/api/banner`)
- `GET` / `POST` (admin) / `PUT :id` (admin) / `DELETE :id` (admin)

### Categorías (`/api/categorias`)
- `GET` / `POST` (admin) / `PUT :id` (admin) / `DELETE :id` (admin)

### Productos (`/api/productos`)
- `GET` (con filtro por categoría) / `GET :id` / `POST` (admin) / `PUT :id` (admin) / `DELETE :id` (admin)

---

## 🛒 Carrito y checkout

El carrito arma el pedido y lo envía por WhatsApp. Si hay sesión de cliente activa, precarga automáticamente nombre, teléfono y ofrece un selector con las direcciones guardadas (con opción de escribir una dirección distinta puntual). Si el usuario es invitado (sin sesión), el formulario queda igual que siempre: todo manual, sin forzar login para comprar.

---

## 💡 Historias completadas — Sprint 4

- **TW-U01 — Registro e Inicio de Sesión (cliente)** — 5 pts ✅
- **TW-U02 — Perfil del Cliente** — 2 pts ✅
- **TW-U03 — Direcciones de Entrega** — 3 pts ✅
- Mejora adicional: precarga de datos de sesión en el checkout del carrito

## 🧭 Decisiones de arquitectura (para tener contexto en futuras sesiones)

- **Se evaluó migrar el frontend a Vue 3** al inicio de Sprint 4 (recomendación de un ingeniero externo). Se hizo el setup completo (Vue 3 + Vite + Pinia + Vue Router) pero **se descartó** porque el resultado visual no replicaba el diseño original y se decidió que no valía la pena el costo de mantenimiento para el alcance actual del proyecto. **El frontend sigue siendo 100% vanilla JS.** Si se retoma esta idea en el futuro, evaluar de nuevo desde cero con más tiempo dedicado a portar el design system.
- **`prisma/dev.db` y `prisma/test.db` NO deben subirse a git** (ver `.gitignore`). En algún momento se subieron por error y causó que los datos se mezclaran entre dos máquinas de trabajo (laptop y PC). Cada entorno genera su propia base local con `migrate dev` + `seed`.
- **Los tests usan un store in-memory**, nunca tocan `dev.db` directamente, para evitar ensuciar datos reales durante el desarrollo.
- **Trabajo multi-máquina:** como no hay una base de datos compartida remota, los datos NO se sincronizan automáticamente entre dispositivos. Si se trabaja desde dos máquinas, hay que tener en cuenta que cada una tiene su propio estado de base de datos.

---

## 🛠️ Solución de problemas conocidos

### ❌ "El puerto 3000 está ocupado"
```bash
# PORT=3001 en .env, o:
netstat -ano | findstr :3000   # Windows
taskkill /PID <PID> /F
```

### ❌ EPERM al instalar dependencias o generar Prisma
Estás trabajando dentro de una carpeta sincronizada por OneDrive. Pausá la sincronización o, mejor, movés el proyecto fuera de OneDrive.

### ❌ Error 500 en endpoints después de clonar en máquina nueva
Probablemente las migraciones no se aplicaron del todo. Corré:
```bash
npx prisma migrate deploy
```

### ❌ "Credenciales incorrectas" con el admin por defecto
Puede que el seed nunca se haya corrido en esa base, o se corrió con otros valores. Verificá con Prisma Studio si existe un usuario con rol ADMIN. **No corras el seed si ya hay datos reales** — pedile a tu asistente de código que cree/resetee el usuario admin puntualmente.

### ❌ Usuarios no se pueden loguear (clientes nuevos)
Verificá que las migraciones de `Usuario`/`Direccion` estén aplicadas (`npx prisma migrate deploy`) y que el endpoint de registro esté devolviendo 200, no 500.

---

## 📞 Contacto y soporte

Para reportar errores o sugerencias, contacta con el equipo de desarrollo.

---

**Última actualización:** Julio 2026 — Sprint 4 completo
**Versión:** 1.1.0
