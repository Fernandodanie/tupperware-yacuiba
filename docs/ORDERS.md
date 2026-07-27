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
