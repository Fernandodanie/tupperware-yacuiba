\set ON_ERROR_STOP on
-- No se imprime ni guarda la contraseña. El envoltorio transmite SOLO un valor
-- base64 por stdin (\set ml_password_b64); la opción getenv permite uso manual.
-- No se permite sobreescribir una contraseña existente con una clave vacía/corta.
\if :{?ml_password_b64}
SELECT convert_from(decode(:'ml_password_b64','base64'),'UTF8') AS ml_password \gset
\else
\getenv ml_password ML_READONLY_PASSWORD
\endif
\if :{?ml_password}
SELECT (char_length(:'ml_password') >= 16) AS ml_password_valida \gset
\if :ml_password_valida
\echo 'Contraseña del rol ML validada (longitud mínima: 16).'
\else
\echo 'ERROR: ML_READONLY_PASSWORD debe contener al menos 16 caracteres; rol intacto.'
DO $$ BEGIN RAISE EXCEPTION 'Contraseña del rol ML demasiado corta'; END $$;
\endif
\else
\echo 'ERROR: ML_READONLY_PASSWORD ausente o vacía; rol intacto.'
DO $$ BEGIN RAISE EXCEPTION 'No se proporcionó contraseña del rol ML'; END $$;
\endif
-- ON_ERROR_STOP=on termina la ejecución no interactiva con código 3 ante
-- cualquiera de las excepciones anteriores; esto es más fiable que \quit 3
-- (\quit no admite código de salida en las versiones estándar de psql).
-- Solo ejecutar conectado como dueño de la BD/administrador de PostgreSQL.
-- Rol dedicado: SELECT únicamente en las cuatro tablas económicas permitidas.
SELECT format('CREATE ROLE ml_lectura LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD %L', :'ml_password')
WHERE NOT EXISTS (SELECT 1 FROM pg_roles WHERE rolname = 'ml_lectura')
\gexec
ALTER ROLE ml_lectura WITH LOGIN NOINHERIT NOSUPERUSER NOCREATEDB NOCREATEROLE NOREPLICATION PASSWORD :'ml_password';
GRANT CONNECT ON DATABASE :"db_name" TO ml_lectura;
GRANT USAGE ON SCHEMA public TO ml_lectura;
REVOKE ALL PRIVILEGES ON ALL TABLES IN SCHEMA public FROM ml_lectura;
-- Permisos de columna para no exponer nombreCliente, telefono, direccion ni IDs de Usuario.
GRANT SELECT ("id", "creadoEn", "estado", "descuentoAplicado") ON public."Pedido" TO ml_lectura;
GRANT SELECT ("id", "pedidoId", "productoId", "subtotal", "cantidad") ON public."ItemPedido" TO ml_lectura;
GRANT SELECT ("id", "categoriaId", "nombre") ON public."Producto" TO ml_lectura;
GRANT SELECT ("id", "nombre") ON public."Categoria" TO ml_lectura;
-- Valida privilegios por columna (SELECT de tabla puede devolver false intencionalmente).
SELECT 'Pedido.id' AS campo, has_column_privilege('ml_lectura','public."Pedido"','id','SELECT') AS puede_leer
UNION ALL SELECT 'Pedido.telefono', has_column_privilege('ml_lectura','public."Pedido"','telefono','SELECT')
UNION ALL SELECT 'Pedido.nombreCliente', has_column_privilege('ml_lectura','public."Pedido"','nombreCliente','SELECT')
UNION ALL SELECT 'ItemPedido.subtotal', has_column_privilege('ml_lectura','public."ItemPedido"','subtotal','SELECT')
UNION ALL SELECT 'Categoria.nombre', has_column_privilege('ml_lectura','public."Categoria"','nombre','SELECT')
UNION ALL SELECT 'Usuario.id', has_column_privilege('ml_lectura','public."Usuario"','id','SELECT')
UNION ALL SELECT 'Direccion.id', has_column_privilege('ml_lectura','public."Direccion"','id','SELECT')
UNION ALL SELECT 'LogAuditoria.id', has_column_privilege('ml_lectura','public."LogAuditoria"','id','SELECT');
-- Falla de forma segura si existen permisos heredados vía PUBLIC u otros grants.
DO $$
BEGIN
  IF has_column_privilege('ml_lectura', 'public."Usuario"', 'id', 'SELECT')
    OR has_column_privilege('ml_lectura', 'public."Direccion"', 'id', 'SELECT')
    OR has_column_privilege('ml_lectura', 'public."LogAuditoria"', 'id', 'SELECT')
    OR has_column_privilege('ml_lectura', 'public."Pedido"', 'telefono', 'SELECT')
    OR has_column_privilege('ml_lectura', 'public."Pedido"', 'nombreCliente', 'SELECT')
    OR has_column_privilege('ml_lectura', 'public."Pedido"', 'direccion', 'SELECT') THEN
    RAISE EXCEPTION 'Rol ML tiene un permiso SELECT no autorizado';
  END IF;
END $$;

\echo 'Verificación de rol y contraseña configurada (sin exponerla):'
SELECT rolname AS rol, (rolpassword IS NOT NULL) AS "contraseña configurada" FROM pg_authid WHERE rolname='ml_lectura';
