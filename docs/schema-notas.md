# Notas del esquema — Etapa 1

## Fuente oficial y correspondencia

- Fuente autorizada: `backups/db/dev.db..bak`. El respaldo con fecha `dev.db.2026-08-03_09_29_51.bak` es idéntico byte por byte.
- No se migran `prisma/dev.db` ni `prisma/test.db` (archivadas y conservadas intactas).
- Esquema actual: 13 modelos Prisma. Se compararon **todas sus columnas escalares** con las tablas SQLite de origen: 13/13 coinciden, sin columnas faltantes ni extras.
- Las nueve migraciones SQL históricas presentes en el ZIP figuran aplicadas en la base autorizada. La tabla `_prisma_migrations` contiene además una décima entrada `20260803120000_add_faq` sin archivo SQL versionado, pero la tabla `Pregunta` y sus siete columnas están presentes y coinciden con el esquema final. No se crea una migración inventada: se registra la anomalía histórica.
- La nueva migración PostgreSQL vive en `backend/prisma/migrations/20261112000000_postgres_initial/`; las antiguas se archivan en `backend/prisma/legacy-sqlite-migrations/`.
- Único cambio en `backend/prisma/schema.prisma`: `provider = "postgresql"`. **No se eliminó, renombró ni modificó ninguna columna de negocio.**

## Modelos y funciones preservados

| Modelo | Propósito / contrato existente |
|---|---|
| `Usuario` | Cuentas admin (`ADMIN`) y clientes (`CLIENTE`), WhatsApp/teléfono único y password hash |
| `Categoria` | Catálogo por categorías |
| `Producto` | Catálogo, inventario, precios Float y estado de publicación |
| `FotoProducto` | Fotos por producto, orden y ruta `/uploads/...` |
| `Banner` | Carrusel, orden, activo y autor de subida |
| `Pedido` | Cliente, dirección, cupón, totales y fecha |
| `ItemPedido` | Producto, cantidad, precio cobrado y subtotal histórico |
| `Direccion` | Direcciones guardadas por cliente, zona y referencia |
| `Favorito` | Pares cliente-producto únicos |
| `Cupon` | Promociones, porcentaje y límites de uso |
| `SobreNosotros` | Contenido de presentación |
| `Pregunta` | FAQ |
| `LogAuditoria` | Historial de acciones, fechas y metadata |

Funciones que deben mantenerse **sin regresiones**: login admin, login cliente, catálogo, favoritos, direcciones, pedidos, cupones, banners, reportes de ventas/exportaciones y auditoría. El código y las rutas se conservaron; el recorrido funcional de punta a punta sigue pendiente de probar en Docker.

## Relación con los datasets de la etapa 04/05

| Campo del dataset | Mapeo histórico propuesto | Limitación |
|---|---|---|
| `cliente_id` | `Pedido.usuarioId` / `Usuario.id` | Anonimizar; nunca copiar PII al EDA |
| `fecha` | `Pedido.creadoEn` (UTC) | Convertir a ISO con zona coherente |
| `producto_id`, `cantidad` | `ItemPedido.productoId` / `cantidad` | Disponible |
| `precio_unitario_bs` | `ItemPedido.precioUnitario` | Float ya usado, mantener JSON numérico |
| `total_linea_bs` | `ItemPedido.subtotal` | Verificar coherencia histórica con descuentos del pedido |
| `descuento_pct` | `Pedido.cuponId` → `Cupon.porcentajeDescuento`, contrastar con `Pedido.descuentoAplicado` | Un descuento puede ser de pedido completo, no necesariamente de línea; no inventar valor |
| `temporada` | Derivar del mes de `Pedido.creadoEn` | Usar calendario compartido de Parte 0, 7.2 |
| `zona` | `Pedido.direccionId` → `Direccion.zona` | Puede faltar; no inferir de texto libre |
| `canal_venta` | No existe en la v1 | **Desconocido** para registros históricos. No asumir WhatsApp sin evidencia |
| `canal_captacion`, `rango_edad` | No existen en la v1 | Se generarán sintéticos para EDA de la etapa 04 |

Se eligió **no añadir columnas** en esta etapa porque el histórico ya contiene cliente, fecha, producto, cantidad y precio realmente cobrado. El dataset EDA por defecto será completamente sintético, separado de datos personales. Si el negocio necesita canales explícitos para nuevos pedidos, se podrá proponer un campo opcional en una migración futura y registrarlo como decisión.

## Diferencias técnicas SQLite → PostgreSQL

- Prisma `DateTime`: SQLite del origen almacena marcas de tiempo en milisegundos UTC; el importador las transforma a `TIMESTAMP(3)` sin perder fecha/hora.
- Dinero: `Float` permanece `DOUBLE PRECISION`; el frontend continúa recibiendo precios como números JSON (sin conversión a `Decimal` texto).
- Búsqueda: los servicios actuales no utilizan `contains` de Prisma; en categorías se hace normalización en JS, y el filtro de producto público se basa en `estado` y `categoriaId`. Las comparaciones de nombres deben reevaluarse al incorporar búsqueda textual futura.
- PostgreSQL impone claves foráneas, unicidad y secuencias; el importador conserva IDs y ejecuta `setval` después de insertar.
- La fuente tiene `PRAGMA integrity_check = ok`, `PRAGMA foreign_key_check` vacío; no hay pedidos sin ítems, ni referencias de cupones, direcciones, productos o favoritos huérfanas.
- El seed nuevo usa operaciones idempotentes, no vacía usuarios ni categorías, y **no se ejecuta automáticamente en producción**.
- Tokens: `JWT_SECRET` firma solo `ADMIN`, y `CLIENTE_JWT_SECRET` solo `CLIENTE`; `tipo` y rol firmados deben coincidir. Tokens v1 deben renovarse con nuevo login.
- `UPLOADS_DIR` configurable; el volumen conserva carpetas históricas de subida. La optimización de imágenes queda para etapa 02.

## Advertencias

La sentencia SQL inicial de PostgreSQL fue preparada revisando los modelos, pero **su ejecución real y la ausencia de drift deben verificarse en un contenedor Linux con Prisma y PostgreSQL antes de desplegar**. No hay prueba de restauración de datos todavía. No se documentan nombres, teléfonos ni direcciones reales, y los respaldos quedan fuera de Git.
