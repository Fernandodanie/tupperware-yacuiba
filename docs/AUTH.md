# Autenticación - TupperWare Yacuiba

Resumen de endpoints y uso cliente para registro/login/logout de clientes.

## Endpoints

- POST /api/auth/registro
  - Body: { nombre, telefono, password }
  - Validaciones: nombre requerido, telefono dígitos 6-15, password mínimo 8 caracteres, al menos un número y letras.
  - Respuestas:
    - 200: { token, usuario: { id, nombre, rol } }
    - 400: { error: 'Teléfono ya registrado' } o { error: '<mensaje validación>' }

- POST /api/auth/login
  - Body: { telefono, password }
  - Respuestas:
    - 200: { token, usuario: { id, nombre, rol } }
    - 401: { error: 'Credenciales inválidas' }

- POST /api/auth/logout
  - Body: {} (opcional)
  - Respuesta: { mensaje: 'Sesión cerrada' }

## Notas de implementación
- No se modificó el schema de Prisma: el modelo `Usuario` ya contiene `telefono` (único), `password`, `rol` y timestamps.
- Para mantener compatibilidad con el código existente, los roles se conservan como `ADMIN` / `CLIENTE`.
- El JWT incluye `id`, `nombre` y `rol` en el payload.
- Logout es principalmente cliente-side (se elimina token del `localStorage`), el endpoint sirve para responder y permitir futuras listas negras si se desea.

## Frontend
- `public/registro.html`: formulario de registro cliente con validación en cliente y uso de `api.auth.registro`.
- `public/cliente-login.html`: formulario de login cliente que usa `api.auth.login`.
- `public/js/api.js`: nuevas funciones `api.auth.registro`, `api.auth.login`, `api.auth.logout` que guardan/eliminan `token`, `rol` y `nombre` en `localStorage`.
- `public/index.html`: se añadió un enlace `Mi cuenta` que muestra el nombre del cliente cuando hay sesión activa.

## Seguridad
- Las contraseñas se hashean con `bcrypt` antes de almacenarse.
- No se incluyen datos sensibles en la URL.

## Próximos pasos recomendados
- (Opcional) Implementar lista negra de JWT para logout efectivo en servidor.
- Añadir página de perfil/editar datos de cliente si se requiere gestión de cuenta.

