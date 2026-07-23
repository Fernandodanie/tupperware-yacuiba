# Direcciones de Entrega - Guía Técnica

## Resumen

Este módulo gestiona las direcciones de entrega de clientes en TupperWare Yacuiba. Cada usuario puede guardar hasta 3 direcciones etiquetadas (Casa, Trabajo, etc.) para facilitar futuros pedidos.

## Funcionalidades

### Backend

1. **Modelo de Base de Datos**
   - Tabla `Direccion` con campos: `id`, `usuarioId`, `alias`, `calle`, `referencia`, `zona`, `createdAt`, `updatedAt`
   - Relación muchos-a-uno con `Usuario`
   - Límite de 3 direcciones por usuario (validado en backend)

2. **Endpoints Protegidos (JWT)**
   - `GET /api/direcciones` - Obtener direcciones del usuario logueado
   - `POST /api/direcciones` - Crear nueva dirección
   - `PUT /api/direcciones/:id` - Actualizar dirección existente
   - `DELETE /api/direcciones/:id` - Eliminar dirección

3. **Seguridad**
   - Validación de propiedad: Un usuario no puede editar/eliminar direcciones de otro usuario
   - Validación de límite: Máximo 3 direcciones por usuario
   - Validación de datos: Campos requeridos y con formato correcto

## Endpoints

### GET /api/direcciones
Obtiene todas las direcciones del usuario autenticado.

**Request**
```
GET /api/direcciones
Authorization: Bearer {token}
```

**Response (200)**
```json
[
  {
    "id": 1,
    "usuarioId": 5,
    "alias": "Casa",
    "calle": "Calle Principal 123",
    "referencia": "Frente al parque",
    "zona": "Centro",
    "createdAt": "2026-07-23T10:30:00Z",
    "updatedAt": "2026-07-23T10:30:00Z"
  }
]
```

**Response (401)**
```json
{ "error": "Token requerido" }
```

### POST /api/direcciones
Crea una nueva dirección de entrega.

**Request**
```
POST /api/direcciones
Authorization: Bearer {token}
Content-Type: application/json

{
  "alias": "Casa",
  "calle": "Calle Principal 123",
  "referencia": "Frente al parque",
  "zona": "Centro"
}
```

**Response (201)**
```json
{
  "id": 1,
  "usuarioId": 5,
  "alias": "Casa",
  "calle": "Calle Principal 123",
  "referencia": "Frente al parque",
  "zona": "Centro",
  "createdAt": "2026-07-23T10:30:00Z",
  "updatedAt": "2026-07-23T10:30:00Z"
}
```

**Response (400)** - Límite alcanzado o validación fallida
```json
{ "error": "Máximo 3 direcciones permitidas" }
```

**Response (401)**
```json
{ "error": "Token requerido" }
```

### PUT /api/direcciones/:id
Actualiza una dirección existente.

**Request**
```
PUT /api/direcciones/1
Authorization: Bearer {token}
Content-Type: application/json

{
  "alias": "Casa Actualizada",
  "calle": "Calle Nueva 456",
  "referencia": "Nueva referencia",
  "zona": "Nueva zona"
}
```

**Response (200)**
```json
{
  "id": 1,
  "usuarioId": 5,
  "alias": "Casa Actualizada",
  "calle": "Calle Nueva 456",
  "referencia": "Nueva referencia",
  "zona": "Nueva zona",
  "createdAt": "2026-07-23T10:30:00Z",
  "updatedAt": "2026-07-23T10:35:00Z"
}
```

**Response (404)**
```json
{ "error": "Dirección no encontrada" }
```

**Response (401)**
```json
{ "error": "Token requerido" }
```

### DELETE /api/direcciones/:id
Elimina una dirección.

**Request**
```
DELETE /api/direcciones/1
Authorization: Bearer {token}
```

**Response (200)**
```json
{ "ok": true }
```

**Response (404)**
```json
{ "error": "Dirección no encontrada" }
```

**Response (401)**
```json
{ "error": "Token requerido" }
```

## Validación

### Campos Requeridos
- `alias`: string, 2-20 caracteres
- `calle`: string, mínimo 3 caracteres
- `referencia`: string, mínimo 3 caracteres
- `zona`: string, mínimo 2 caracteres

### Reglas de Negocio
- Máximo 3 direcciones por usuario
- Un usuario solo puede ver/editar/eliminar sus propias direcciones
- No hay duplicados forzados de alias (permite múltiples direcciones con mismo alias)

## Frontend

### API Client (`api.direcciones`)

```javascript
// Listar direcciones del usuario
await api.direcciones.listar()

// Crear nueva dirección
await api.direcciones.crear({
  alias: 'Casa',
  calle: 'Calle Principal 123',
  referencia: 'Frente al parque',
  zona: 'Centro'
})

// Actualizar dirección
await api.direcciones.actualizar(1, {
  alias: 'Casa Actualizada',
  calle: 'Nueva calle',
  referencia: 'Nueva referencia',
  zona: 'Nueva zona'
})

// Eliminar dirección
await api.direcciones.eliminar(1)
```

### UI en perfil.html

La sección "Mis Direcciones" en `/perfil.html` permite:

1. **Listar direcciones** - Muestra contador 0/3
2. **Agregar dirección** - Botón deshabilitado si ya hay 3 direcciones
3. **Editar dirección** - Icono ✏️ abre formulario con datos precargados
4. **Eliminar dirección** - Icono 🗑️ con confirmación antes de eliminar
5. **Formulario** - Valida campos antes de enviar, muestra mensajes de error

## Esquema de Base de Datos

```prisma
model Direccion {
  id        Int      @id @default(autoincrement())
  usuarioId Int
  usuario   Usuario  @relation(fields: [usuarioId], references: [id])
  alias     String
  calle     String
  referencia String
  zona      String
  createdAt DateTime @default(now())
  updatedAt DateTime @updatedAt
}
```

Relación en `Usuario`:
```prisma
model Usuario {
  // ... otros campos
  direcciones Direccion[]
}
```

## Migración

Para aplicar el modelo a la base de datos:

```bash
npx prisma migrate dev --name add_direcciones
```

Esto crea la migración `20260723003335_add_direcciones` en `prisma/migrations/`.

## Testing

Se incluyen 21 tests en `tests/direcciones.test.js` que cubren:

- Listado de direcciones (autorización, lista vacía)
- Creación (exitosa, validación, límite de 3)
- Actualización (autorización, validación, no existe)
- Eliminación (autorización, verificación, no existe)
- Seguridad (acceso no autorizado a direcciones de otros usuarios)

Ejecutar tests:
```bash
npm test -- tests/direcciones.test.js
```

## Performance

- Carga de direcciones: < 100ms (en base de datos real)
- Creación: < 100ms
- Actualización: < 100ms
- Eliminación: < 100ms
- Render del listado: < 50ms (JavaScript puro)

## Notas de Implementación

1. **Test Store**: Usa `global.testDirecciones` para almacenar direcciones en memoria durante tests, aislado del test-store.js compartido
2. **Autorización**: Cada endpoint verifica `req.usuario.id` contra `usuarioId` de la dirección
3. **Límite de 3**: Verificado en el servicio (válido en test y producción)
4. **Frontend**: Sin librerías externas, solo JavaScript vanilla con API client compartido
5. **Errores**: Respuestas JSON consistentes con campo `error`

## Ejemplos de Uso Completo

### Cliente Nuevo Agregando Direcciones

1. Usuario se registra
2. Navega a `/perfil.html`
3. Ve "No tienes direcciones guardadas"
4. Hace click en "Agregar primera dirección"
5. Completa formulario y guarda
6. Repite para segunda y tercera dirección
7. Cuarto intento muestra error "Máximo 3 direcciones permitidas"

### Editando Dirección Existente

1. Usuario en `/perfil.html` ve sus 3 direcciones
2. Hace click en ✏️ de una dirección
3. Formulario se rellena con datos actuales
4. Cambia campos necesarios
5. Hace click en "Actualizar"
6. Dirección se actualiza en lista

### Eliminando Dirección

1. Usuario hace click en 🗑️
2. Se muestra confirmación "¿Estás seguro?"
3. Si confirma, dirección se elimina
4. Contador vuelve a actualizar (ej: 3/3 → 2/3)

## Pruebas Manuales Validadas (2026-07-23)

Se completó validación end-to-end en navegador real de toda la funcionalidad:

### Flujo Testado

**Registro e Inicio de Sesión**
- ✅ Usuario "Test Direcciones User" registrado con teléfono 5554444444
- ✅ Token JWT generado y persistido en localStorage
- ✅ Sesión validada en /perfil.html

**Creación de Direcciones (CREATE)**
- ✅ Primera dirección: "Casa" (Calle 123, Frente parque, Centro) - contador: 1/3
- ✅ Segunda dirección: "Trabajo" (Avenida Principal 456, Edificio Corporativo, Zona Industrial) - contador: 2/3
- ✅ Tercera dirección: "Gym" (Calle Deportiva 789, Esquina con Avenida, Barrio Sur) - contador: 3/3
- ✅ Botón "Agregar dirección" deshabilitado al alcanzar límite

**Límite de 3 Direcciones**
- ✅ Backend rechaza 4ª dirección con HTTP 400: "Máximo 3 direcciones permitidas"
- ✅ Frontend no permite agregar cuando ya hay 3

**Actualización de Direcciones (UPDATE)**
- ✅ Edición de "Casa": cambio de calle a "Calle 456 Actualizada"
- ✅ Formulario pre-rellena correctamente con datos existentes
- ✅ Botón cambió de "Guardar" a "Actualizar" en modo edición
- ✅ Cambios persisten en base de datos

**Eliminación de Direcciones (DELETE)**
- ✅ Eliminación de "Trabajo"
- ✅ Diálogo de confirmación aparece antes de eliminar
- ✅ Contador actualiza de 3/3 a 2/3
- ✅ Botón "Agregar dirección" se habilita nuevamente

**Persistencia y Autorización**
- ✅ Direcciones persisten en base de datos SQLite (dev.db)
- ✅ Solo el usuario propietario puede ver/editar/eliminar sus direcciones
- ✅ Al refrescar la página, direcciones se cargan correctamente

**Validación y UX**
- ✅ Mensajes de éxito muestran: "Dirección guardada exitosamente", "Dirección actualizada exitosamente"
- ✅ Validaciones de cliente-side funcionan (campos requeridos)
- ✅ Interfaz responsive (probado en viewport de escritorio)
- ✅ Carga rápida de página (< 1 segundo)

### Incidentes Encontrados y Resueltos

**Prisma Model Mapping Error (Resuelto)**
- Síntoma: "Could not find mapping for model Direccion" en producción
- Causa: Cliente Prisma no regenerado tras cambios de schema
- Solución: Ejecutado `npx prisma generate` después de eliminar caché
- Resultado: Todos los endpoints funcionan correctamente

**Logging de Depuración (Limpiado)**
- Se removió logging de depuración (console.log) de controladores
- Código mantenido limpio para producción
- Todas las pruebas siguen pasando
