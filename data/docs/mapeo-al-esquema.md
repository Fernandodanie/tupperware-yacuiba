# Mapeo del dataset sintético al esquema Prisma/PostgreSQL · preparación para Etapa 5

**No se cargan datos a PostgreSQL en esta etapa.** Los 36 productos, cinco categorías y todos los clientes y ventas del CSV **son simulados**, no productos de Tupperware Yacuiba verificados. Recomendación para Etapa 5: `DATA_SOURCE=csv` como vía de prueba inicial.

| CSV / campo | Modelo/campo Prisma | Mapeo / advertencia |
|---|---|---|
| `clientes.cliente_id` | `Usuario.id` | ID sintético ≥100001, solo para base de demostración aislada |
| `clientes.fecha_registro` | `Usuario.creadoEn` | Fecha de alta simulada |
| `clientes.zona` | `Direccion.zona` | En esquema es entidad relacional; **Sin especificar** es valor permitido en CSV, no dirección inventada |
| `clientes.canal_captacion` | Sin columna | Variable artificial; conservar en CSV |
| `clientes.rango_edad` | Sin columna | Variable artificial; conservar en CSV |
| `productos.producto_id` | `Producto.id` | IDs nuevos, sin referencia a producto del respaldo QA |
| `productos.nombre` | `Producto.nombre` | Todos los nombres son inventados con producto/tamaño plausible |
| `productos.categoria` | `Categoria.nombre` / `Producto.categoriaId` | **Cinco categorías sintéticas**: conservacion, cocina, loncheras, botellas, servir |
| `productos.precio_bs` | `Producto.precio` | Cada precio Bs está explícitamente asignado en catálogo de ejemplo; Float en Prisma |
| `ventas.venta_id` | `ItemPedido.id` | Una fila por ítem sintético; posibles saltos en IDs por exclusión |
| `ventas.pedido_id` | `Pedido.id` / `ItemPedido.pedidoId` | Varios ítems por pedido, si no se excluyeron todos sus ítems |
| `ventas.fecha` | `Pedido.creadoEn` | Fecha del pedido; ISO y uniforme |
| `ventas.cliente_id` | `Pedido.usuarioId` | Relación solo en base de demostración |
| `ventas.producto_id` | `ItemPedido.productoId` | Relación a catálogo ficticio |
| `ventas.cantidad` | `ItemPedido.cantidad` | Entero 1–4, sin valores atípicos excluidos |
| `ventas.precio_unitario_bs` | `ItemPedido.precioUnitario` | Precio cobrado bruto antes del descuento, ajustado en el tiempo |
| `ventas.descuento_pct` | `Pedido.descuentoAplicado` / `Pedido.cuponId` | En CSV el descuento es % compartido por pedido; **en Prisma `descuentoAplicado` es monto en Bs**, se calcula a partir de subtotal y total. Cupón opcional, sin copiar códigos reales |
| `ventas.total_linea_bs` | `ItemPedido.subtotal` / `Pedido.total` | CSV neto de descuento; `ItemPedido.subtotal` real es usualmente bruto. Confirmar antes de importar; total del pedido = suma de netos |
| `ventas.canal_venta` | Sin columna | Variable artificial, `web` permitida solo a partir de 2026-06-07 |
| `ventas.temporada` | Sin columna | Derivable directamente de la fecha, sin modificar Prisma |

## Requisitos de una eventual importación a DEMO

`Usuario` exige nombre, teléfono único y contraseña hash; **nunca** reutilizar teléfonos, direcciones ni contraseñas del negocio. Para una base exclusiva de demostración se podrían crear identificadores no telefónicos claramente falsos (por ejemplo `DEMO-NO-TEL-100001`) si las validaciones lo permiten, más hashes de contraseñas aleatorias descartadas. La carga segura aún **no** está implementada.

`Producto` también exige campos como descripción, stock, estado, autor y categoría vinculada: diseñar valores explícitamente ficticios y validarlos antes de la carga. `Pedido` necesita campos de contacto, dirección, subtotal, descuento monetario, total y estado; no inventar datos personales reales.

`Direccion`, `Favorito`, `Banner`, `Cupon`, `Usuario` y `LogAuditoria` **no se copian** de la fuente autorizada para el EDA. Los descuentos de la simulación se aplican de forma uniforme a todas las líneas de cada pedido. Las observaciones mensuales son solo 36, por lo que se recomienda validar cualquier predicción frente a *seasonal naive* sin fuga temporal.
