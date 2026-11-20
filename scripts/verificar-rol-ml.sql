-- Verificación sin imprimir secretos. Usar una cuenta administradora de la BD.
\set ON_ERROR_STOP on
WITH pruebas AS (
 SELECT 'Pedido.id' AS campo, has_column_privilege('ml_lectura','public."Pedido"','id','SELECT') AS permitido, true AS esperado
 UNION ALL SELECT 'Pedido.creadoEn',has_column_privilege('ml_lectura','public."Pedido"','creadoEn','SELECT'),true
 UNION ALL SELECT 'Pedido.descuentoAplicado',has_column_privilege('ml_lectura','public."Pedido"','descuentoAplicado','SELECT'),true
 UNION ALL SELECT 'ItemPedido.subtotal',has_column_privilege('ml_lectura','public."ItemPedido"','subtotal','SELECT'),true
 UNION ALL SELECT 'Producto.categoriaId',has_column_privilege('ml_lectura','public."Producto"','categoriaId','SELECT'),true
 UNION ALL SELECT 'Producto.nombre',has_column_privilege('ml_lectura','public."Producto"','nombre','SELECT'),true
 UNION ALL SELECT 'Categoria.nombre',has_column_privilege('ml_lectura','public."Categoria"','nombre','SELECT'),true
 UNION ALL SELECT 'Pedido.telefono',has_column_privilege('ml_lectura','public."Pedido"','telefono','SELECT'),false
 UNION ALL SELECT 'Pedido.nombreCliente',has_column_privilege('ml_lectura','public."Pedido"','nombreCliente','SELECT'),false
 UNION ALL SELECT 'Pedido.direccion',has_column_privilege('ml_lectura','public."Pedido"','direccion','SELECT'),false
 UNION ALL SELECT 'Usuario.id',has_column_privilege('ml_lectura','public."Usuario"','id','SELECT'),false
 UNION ALL SELECT 'Direccion.id',has_column_privilege('ml_lectura','public."Direccion"','id','SELECT'),false
 UNION ALL SELECT 'LogAuditoria.id',has_column_privilege('ml_lectura','public."LogAuditoria"','id','SELECT'),false
)
SELECT campo, permitido, esperado, (permitido = esperado) AS correcto FROM pruebas;
DO $$
BEGIN
 IF NOT (has_column_privilege('ml_lectura','public."Pedido"','id','SELECT')
 AND has_column_privilege('ml_lectura','public."Pedido"','creadoEn','SELECT')
 AND has_column_privilege('ml_lectura','public."ItemPedido"','subtotal','SELECT')
 AND has_column_privilege('ml_lectura','public."Producto"','categoriaId','SELECT')
 AND has_column_privilege('ml_lectura','public."Producto"','nombre','SELECT')
 AND has_column_privilege('ml_lectura','public."Categoria"','nombre','SELECT'))
 OR has_column_privilege('ml_lectura','public."Pedido"','telefono','SELECT')
 OR has_column_privilege('ml_lectura','public."Pedido"','nombreCliente','SELECT')
 OR has_column_privilege('ml_lectura','public."Pedido"','direccion','SELECT')
 OR has_column_privilege('ml_lectura','public."Usuario"','id','SELECT')
 OR has_column_privilege('ml_lectura','public."Direccion"','id','SELECT')
 OR has_column_privilege('ml_lectura','public."LogAuditoria"','id','SELECT') THEN
   RAISE EXCEPTION 'Permisos ML no cumplen el mínimo privilegio';
 END IF;
END $$;

-- Una fila adicional: nunca se muestra el hash, solo su presencia.
SELECT rolname AS rol, (rolpassword IS NOT NULL) AS "contraseña configurada" FROM pg_authid WHERE rolname = 'ml_lectura';
DO $$ BEGIN IF NOT EXISTS (SELECT 1 FROM pg_authid WHERE rolname='ml_lectura' AND rolpassword IS NOT NULL) THEN RAISE EXCEPTION 'Rol ML sin contraseña configurada'; END IF; END $$;
