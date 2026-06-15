# TupperWare Yacuiba

Plataforma web para la distribuidora de productos Tupperware en Yacuiba, Bolivia. Incluye catálogo público con carrusel de banners, sistema de productos por categorías, y panel de administración para gestionar banners, categorías y productos.

## 🛠️ Stack tecnológico

- **Frontend:** HTML / CSS / JavaScript vanilla
- **Backend:** Node.js + Express 5
- **Base de datos:** SQLite (vía Prisma ORM v4)
- **Autenticación:** JWT + bcrypt
- **Subida de archivos:** Multer

## 📋 Requisitos previos

- [Node.js](https://nodejs.org/) v20 o superior (requerido por `sqlite3`)
- npm (incluido con Node.js)

## 🚀 Instalación

1. **Clonar el repositorio**

   ```bash
   git clone <url-del-repositorio>
   cd tupperware-yacuiba
   ```

2. **Instalar dependencias**

   ```bash
   npm install
   ```

3. **Configurar variables de entorno**

   Copiar el archivo de ejemplo y completarlo:

   ```bash
   cp .env.example .env
   ```

   El archivo `.env` debe contener:

   ```env
   DATABASE_URL="file:./prisma/dev.db"
   JWT_SECRET="cambia-esto-por-una-clave-secreta-larga-y-aleatoria"
   PORT=3000
   ```

   > ⚠️ El archivo `.env` no se sube al repositorio (está en `.gitignore`). Cada equipo de desarrollo debe crear su propio archivo con sus propios valores.

4. **Generar el cliente de Prisma**

   ```bash
   npx prisma generate
   ```

5. **Aplicar las migraciones (crear la base de datos)**

   ```bash
   npx prisma migrate dev
   ```

   Esto creará el archivo `prisma/dev.db` con todas las tablas necesarias.

6. **Crear datos iniciales (usuario admin, categorías, etc.)**

   ```bash
   npm run seed
   ```

## ▶️ Ejecutar el proyecto

**Modo desarrollo** (reinicia automáticamente al guardar cambios):

```bash
npm run dev
```

**Modo normal:**

```bash
npm start
```

El servidor quedará disponible en:

- **Catálogo público:** [http://localhost:3000](http://localhost:3000)
- **Login admin:** [http://localhost:3000/login.html](http://localhost:3000/login.html)
- **Panel admin:** [http://localhost:3000/admin/dashboard.html](http://localhost:3000/admin/dashboard.html)

> El puerto puede variar según el valor de `PORT` en tu `.env`.

## 📁 Estructura del proyecto

```
tupperware-yacuiba/
├── prisma/
│   ├── schema.prisma     # Modelos de la base de datos
│   ├── seed.js           # Script de datos iniciales (npm run seed)
│   └── dev.db            # Base de datos SQLite (no se sube al repo)
├── public/
│   ├── index.html         # Catálogo público
│   ├── login.html          # Login admin
│   ├── admin/
│   │   ├── dashboard.html  # Panel: banners y categorías
│   │   └── productos.html  # Panel: gestión de productos
│   ├── css/
│   │   ├── main.css        # Design system (tokens, componentes)
│   │   ├── animations.css  # Animaciones y scroll-reveal
│   │   ├── home.css         # Estilos del catálogo público
│   │   └── admin.css        # Estilos del panel admin
│   └── js/
│       ├── api.js          # Cliente API (fetch + auth)
│       └── animations.js   # Scroll-reveal e interacciones
├── src/                    # Rutas y lógica del backend (Express)
├── uploads/                 # Imágenes subidas (banners/productos, no se sube al repo)
├── server.js                # Punto de entrada del servidor
├── .env                      # Variables de entorno (no se sube al repo)
├── .env.example              # Plantilla de variables de entorno
└── .gitignore
```

## 🎨 Sistema de diseño

El proyecto usa una paleta "Premium Cálido Minimalista":

- **Coral** `#E8501A` — color primario / CTAs
- **Navy** `#1A2E4A` — color secundario / textos prominentes
- **Cream** `#FDFAF6` — fondo general

Tipografías: `Playfair Display` (títulos) + `Inter` (UI), cargadas vía Google Fonts.

## 📦 Scripts disponibles

| Comando | Descripción |
|---|---|
| `npm run dev` | Inicia el servidor en modo desarrollo (auto-reinicio con `--watch`) |
| `npm start` | Inicia el servidor en modo normal |
| `npm run seed` | Crea datos iniciales (usuario admin, categorías base, etc.) |
| `npx prisma studio` | Abre interfaz visual de la base de datos en `http://localhost:5555` |
| `npx prisma migrate dev` | Aplica migraciones pendientes |
| `npx prisma generate` | Regenera el cliente de Prisma tras cambios en el schema |

---

Desarrollado para la distribuidora TupperWare Yacuiba, Bolivia.