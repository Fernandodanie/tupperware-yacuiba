# Flujo de pedidos y cancelaciones

## Estados de pedido
- NUEVO
- EN_PROCESO
- ENVIADO
- ENTREGADO
- CANCELADO

## Reglas de cancelación
- Un cliente solo puede cancelar sus propios pedidos si están en NUEVO o EN_PROCESO.
- Un administrador puede cancelar cualquier pedido que aún esté en NUEVO o EN_PROCESO.
- Al cancelar, el stock de los productos del pedido se restaura y el estado del pedido pasa a CANCELADO.

## Endpoints
- PATCH /api/pedidos/:id/cancelar
  - Requiere token válido.
  - Cliente: solo para sus propios pedidos.
  - Admin: para cualquier pedido elegible.
- GET /api/pedidos/mios
  - Devuelve todos los pedidos del cliente autenticado con su estado, total, dirección y lista de productos.
  - Acepta filtros opcionales por query params: estado, desde y hasta.

## Historial de compras para clientes
- La vista de Mis pedidos ahora separa los pedidos activos de los cerrados para que los clientes identifiquen rápido cuáles siguen en curso y cuáles ya terminaron.
- Cada pedido del historial ofrece un detalle expandible con productos, precio unitario por línea, dirección y fecha de la última actualización.
- Los estados finales ENTREGADO y CANCELADO se muestran con badges claros y consistentes con el panel administrativo.
