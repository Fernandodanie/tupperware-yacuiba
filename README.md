# TupperWare Yacuiba

Plataforma web para la distribuidora de productos Tupperware en Yacuiba, Bolivia. Incluye catálogo público con carrusel de banners, sistema de productos por categorías, filtros dinámicos, y panel de administración completo para gestionar banners, categorías y productos.

## 🛠️ Stack tecnológico

- **Frontend:** HTML / CSS / JavaScript vanilla (sin frameworks)
- **Backend:** Node.js + Express 5
- **Base de datos:** SQLite (vía Prisma ORM v4)
- **Autenticación:** JWT + bcrypt
- **Subida de archivos:** Multer

## 📋 Requisitos previos

### Node.js v20 o superior

**Verifica que tienes Node.js instalado:**

```bash
node --version
npm --version
```

Si no lo tienes, descárgalo aquí: https://nodejs.org/ (elige la versión **LTS** recomendada)

**En Windows/Mac/Linux:**
- Descarga el instalador desde nodejs.org
- Ejecuta el instalador y sigue los pasos
- Verifica la instalación con los comandos anteriores
- Reinicia tu terminal/PowerShell si es necesario

---

## 🚀 Instalación y levantamiento del proyecto

### 1. Clonar el repositorio

```bash
git clone <url-del-repositorio>
cd tupperware-yacuiba
```

### 2. Instalar dependencias

```bash
npm install
```

Esto instalará Express, Prisma, SQLite y todas las librerías necesarias.

### 3. Configurar variables de entorno

Copia el archivo de plantilla:

```bash
# Windows (PowerShell)
Copy-Item .env.example .env

# Mac/Linux
cp .env.example .env
```

Luego abre el archivo `.env` y reemplaza los valores:

```env
DATABASE_URL="file:./prisma/dev.db"
JWT_SECRET="tu-clave-secreta-aleatoria-minimo-32-caracteres"
PORT=3000
```

> ⚠️ El archivo `.env` contiene datos sensibles y NO se sube al repositorio. Cada equipo debe crear su propio.

### 4. Generar cliente de Prisma

```bash
npx prisma generate
```

### 5. Crear la base de datos y aplicar migraciones

```bash
npx prisma migrate dev
```

Esto crea el archivo `prisma/dev.db` con todas las tablas.

### 6. Cargar datos iniciales (usuario admin, categorías)

```bash
npm run seed
```

**Credenciales por defecto:**
- **Usuario:** Admin Tupperware (teléfono: 0000000000)
- **Contraseña:** `Admin123!`

---

## ▶️ Ejecutar el proyecto

### Modo desarrollo (reinicia al guardar cambios):

```bash
npm run dev
```

### Modo producción normal:

```bash
npm start
```

**El servidor estará disponible en:**

| URL | Descripción |
|---|---|
| http://localhost:3000 | Catálogo público |
| http://localhost:3000/login.html | Formulario de login admin |
| http://localhost:3000/admin/dashboard.html | Panel de administración |

> El puerto puede cambiar si modificas `PORT` en `.env`

### Detener el servidor:

Presiona `Ctrl + C` en la terminal.

---

## 📁 Estructura del proyecto

```
tupperware-yacuiba/
├── prisma/
│   ├── schema.prisma      # Modelos de base de datos (Usuarios, Banners, etc.)
│   ├── seed.js            # Script para datos iniciales (admin, categorías)
│   ├── migrations/        # Historial de cambios en BD
│   └── dev.db             # Base de datos SQLite (se crea automáticamente)
│
├── public/
│   ├── index.html         # Catálogo público con carrusel
│   ├── login.html         # Login de admin
│   ├── admin/
│   │   ├── dashboard.html # Panel: gestión de banners y categorías
│   │   └── productos.html # Panel: gestión de productos
│   ├── css/
│   │   ├── main.css       # Design system (variables, componentes base)
│   │   ├── animations.css # Scroll-reveal, transiciones
│   │   ├── home.css       # Estilos catálogo público
│   │   └── admin.css      # Estilos panel admin
│   └── js/
│       ├── api.js         # Cliente HTTP (fetch + manejo de JWT)
│       └── animations.js  # Animaciones e interacciones
│
├── src/                   # Backend (Node.js + Express)
│   ├── app.js             # Configuración de Express
│   ├── config/
│   │   ├── database.js    # Conexión a Prisma
│   │   └── multer.js      # Configuración de subidas
│   ├── middlewares/
│   │   └── auth.js        # Validación de JWT
│   └── modules/           # Rutas y servicios (auth, banners, categorías, productos)
│
├── uploads/               # Carpeta de imágenes (banners/ y productos/)
├── server.js              # Punto de entrada (servidor principal)
├── package.json           # Dependencias del proyecto
├── .env                   # Variables de entorno (no se sube al repo)
├── .env.example           # Plantilla de .env
└── README.md              # Este archivo
```

---

## 📦 Scripts disponibles

```bash
npm run dev          # Inicia servidor en modo desarrollo (auto-reinicio)
npm start            # Inicia servidor en modo producción
npm run seed         # Crea usuario admin, categorías iniciales
```

### Comandos útiles de Prisma:

```bash
npx prisma studio        # Abre interfaz gráfica de BD (http://localhost:5555)
npx prisma migrate dev   # Aplica migraciones pendientes
npx prisma generate     # Regenera el cliente de Prisma
```

---

## 🎨 Sistema de diseño

**Paleta Premium Cálido Minimalista:**
- **Coral** `#E8501A` — Color primario, botones y CTAs
- **Navy** `#1A2E4A` — Fondos oscuros, textos secundarios
- **Cream** `#FDFAF6` — Fondo general

**Tipografías:**
- `Playfair Display` — Títulos y headings
- `Inter` — UI, body text, labels

---

## 🔐 Sistema de autenticación

### Acceso al panel admin:

1. Ve a http://localhost:3000/login.html
2. Ingresa credenciales por defecto:
   - **Usuario/Teléfono:** `0000000000`
   - **Contraseña:** `Admin123!`
3. Accede al dashboard en http://localhost:3000/admin/dashboard.html

### Cambiar credenciales:

En el panel admin > Perfil (si es implementado), o ejecuta:

```bash
# Conecta con Prisma Studio
npx prisma studio

# Busca la tabla 'Usuario' y edita el registro
```

---

## 🛠️ Solución de problemas

### ❌ "El puerto 3000 está ocupado"

El puerto ya está en uso. Opciones:

```bash
# Opción 1: Cambiar el puerto en .env
# Edita .env y cambia: PORT=3001

# Opción 2: Encontrar y matar el proceso (Windows)
netstat -ano | findstr :3000
taskkill /PID <PID> /F

# Mac/Linux
lsof -i :3000
kill -9 <PID>
```

### ❌ "npm install falla con sqlite3"

`sqlite3` requiere compilación. Soluciones:

```bash
# Windows: Asegúrate de tener Node-GYP instalado
npm install -g node-gyp
npm install

# Mac/Linux: Instala herramientas de compilación
# Fedora/RHEL
sudo yum install python3 make gcc-c++

# Ubuntu/Debian
sudo apt-get install python3 build-essential
```

### ❌ "database.ts not found"

El archivo `.ts` es solo referencia. El proyecto usa JavaScript (`.js`).

```bash
# Elimina node_modules y reinstala
rm -rf node_modules package-lock.json
npm install
npx prisma generate
```

### ❌ Usuarios no se pueden loguear

Verifica que ejecutaste el seed:

```bash
npm run seed
```

Luego intenta con las credenciales por defecto.

### ❌ "PROTOTIPO_NO_DECLARADO" o errores de dependencias

```bash
# Limpia cache de npm
npm cache clean --force

# Reinstala
rm -rf node_modules
npm install
npx prisma generate
```

---

## 📡 Endpoints principales de la API

### Autenticación
- `POST /api/auth/login` — Login de admin
- `POST /api/auth/logout` — Logout

### Banners
- `GET /api/banner` — Obtener todos los banners
- `POST /api/banner` — Crear banner (admin)
- `PUT /api/banner/:id` — Actualizar banner (admin)
- `DELETE /api/banner/:id` — Eliminar banner (admin)

### Categorías
- `GET /api/categorias` — Obtener todas las categorías
- `POST /api/categorias` — Crear categoría (admin)
- `PUT /api/categorias/:id` — Actualizar categoría (admin)
- `DELETE /api/categorias/:id` — Eliminar categoría (admin)

### Productos
- `GET /api/productos` — Obtener productos (con filtro por categoría)
- `GET /api/productos/:id` — Obtener un producto
- `POST /api/productos` — Crear producto (admin)
- `PUT /api/productos/:id` — Actualizar producto (admin)
- `DELETE /api/productos/:id` — Eliminar producto (admin)

---

## 🗄️ Estructura de base de datos

### Tabla: Usuario
```
id, nombre, telefono, password, rol (ADMIN|USER), createdAt, updatedAt
```

### Tabla: Categoria
```
id, nombre, descripcion, createdAt, updatedAt
```

### Tabla: Banner
```
id, imagenUrl, titulo, subtitulo, orden, activo, createdAt, updatedAt
```

### Tabla: Producto
```
id, nombre, precio, stock, descripcion, categoriaId, createdAt, updatedAt
```

### Tabla: Foto (de productos)
```
id, url, productoId, createdAt, updatedAt
```

---

## 💡 Características principales

✅ Catálogo público con búsqueda por categoría  
✅ Carrusel de banners con crossfade y autoplay  
✅ Sistema de productos con filtros dinámicos  
✅ Panel de administración (dashboard)  
✅ Gestión de imágenes (upload automático)  
✅ Autenticación JWT con bcrypt  
✅ Base de datos SQLite persistente  
✅ Responsive design (mobile-first)  
✅ Botones de WhatsApp integrados  

---

## 📞 Contacto y soporte

Para reportar errores o sugerencias, contacta con el equipo de desarrollo.

---

**Última actualización:** Junio 2026  
**Versión:** 1.0.0