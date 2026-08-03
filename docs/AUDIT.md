# Auditoría administrativa

## Alcance

La auditoría registra eventos sensibles para el panel administrativo, incluyendo:

- Inicio de sesión exitoso y fallido.
- Acciones de gestión sobre banners, categorías, productos, pedidos, cupones, contenido de Sobre Nosotros y preguntas frecuentes.

## Política de seguridad

Los registros nunca almacenan ni exponen:

- Contraseñas.
- Password hashes.
- Tokens JWT.
- Secrets o headers de autorización.

En su lugar, se registran únicamente metadatos seguros como ID del usuario, nombre, acción, entidad y detalle de negocio.

## Endpoint

- GET /api/admin/logs
- Soporta filtros por tipo de acción: `tipoAccion`
- Soporta filtros por rango de fechas: `desde` y `hasta`

## Panel admin

El panel de auditoría está disponible en:

- /admin/logs.html
