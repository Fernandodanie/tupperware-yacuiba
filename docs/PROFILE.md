# Perfil del Cliente - TupperWare Yacuiba

Resumen de endpoints y uso cliente para obtener y actualizar perfil de clientes autenticados.

## Endpoints

- GET /api/usuarios/me
  - Requiere: JWT válido en header `Authorization: Bearer <token>`
  - Respuestas:
    - 200: { id, nombre, telefono, rol, creadoEn }
    - 401: { error: 'Token requerido' } o { error: 'Token inválido o expirado' }

- PUT /api/usuarios/me
  - Requiere: JWT válido en header `Authorization: Bearer <token>`
  - Body: { nombre?, telefono? } (al menos uno requerido)
  - Validaciones:
    - nombre opcional: si se proporciona, no puede estar vacío.
    - telefono opcional: si se proporciona, debe ser dígitos 6-15 y no estar en uso por otro usuario.
    - Al menos uno de los campos debe estar presente.
  - Respuestas:
    - 200: { id, nombre, telefono, rol, creadoEn }
    - 400: { error: '<mensaje validación>' } o { error: 'Teléfono ya está en uso' }
    - 401: { error: 'Token requerido' } o { error: 'Token inválido o expirado' }
    - 404: { error: 'Usuario no encontrado' }

## Notas de implementación
- Los endpoints están en el módulo `src/modules/usuarios/` con patrón controller/service/routes.
- El middleware `verifyToken` valida y extrae el JWT del header Authorization.
- La respuesta NO incluye el hash de password por seguridad.
- El middleware `requireRole` puede usarse en el futuro si se necesita control de acceso por rol.
- En ambiente de test (`NODE_ENV=test`), se usa un almacén en memoria para evitar afectar la BD real.

## Frontend
- `public/perfil.html`: página protegida de perfil de cliente que:
  - Redirige a login si no hay token válido en `localStorage`.
  - Muestra datos en modo lectura (nombre, teléfono).
  - Permite editar con validación cliente igual que registro.html.
  - Actualiza `localStorage` después de guardar cambios.
- `public/js/api.js`: nuevas funciones:
  - `api.perfil.obtenerPerfil()`: GET /api/usuarios/me
  - `api.perfil.actualizarPerfil({ nombre, telefono })`: PUT /api/usuarios/me
- `public/index.html`: se mejoró el header:
  - El enlace "Hola, [Nombre]" ahora es un botón que abre dropdown.
  - Dropdown muestra "Mi Perfil" (link a perfil.html) y "Cerrar sesión" (logout).
  - Al cerrar sesión, se elimina token/rol/nombre de localStorage y se redirige a inicio.

## Seguridad
- Se valida que el teléfono no esté en uso por otro usuario (unicidad).
- No se expone el hash de password en ninguna respuesta.
- La sesión es validada en cada petición mediante JWT.
- No hay datos sensibles en la URL.
- El nombre en localStorage se actualiza inmediatamente después de cambios en perfil para mantener coherencia en el header.

## Validación cliente vs servidor
- Cliente: nombre mínimo 3 caracteres, teléfono formato dígitos 6-15, al menos un campo.
- Servidor: se re-valida lo mismo con express-validator y reglas de negocio (unicidad de teléfono).

## Pruebas
- `tests/usuarios.test.js`: suite completa con Jest+Supertest:
  - GET /api/usuarios/me (éxito, sin token, token inválido).
  - PUT /api/usuarios/me (actualizar nombre, teléfono, ambos).
  - Validación de teléfono duplicado.
  - Validación de sin cambios.
  - Validación de formato inválido.
  - Verificación de que password nunca se expone.

## Favoritos
- Endpoint protegido: GET /api/favoritos, POST /api/favoritos, DELETE /api/favoritos/:productoId
- Requiere JWT de cliente para listar/agregar/eliminar.
- Cada usuario puede marcar un producto como favorito una sola vez (constraint unique por usuario/producto).
- En el catálogo, el botón de corazón permite alternar el estado y el perfil muestra la lista guardada.

## Próximos pasos recomendados
- Implementar cambio de contraseña (endpoint PUT /api/usuarios/me/password).
- Agregar opción de confirmar cambios de teléfono vía SMS.
- Exportar/descargar historial de pedidos desde perfil.
