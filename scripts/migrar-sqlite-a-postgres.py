#!/usr/bin/env python3
"""Migración transaccional, idempotente y con privacidad de SQLite a PostgreSQL.

La base de origen se abre en solo lectura y se examina exclusivamente una copia
transitoria creada con sqlite3.backup(). Nunca se escribe en el origen.
"""

import argparse
from datetime import datetime, timedelta, timezone
import re
import os
from pathlib import Path
import sqlite3
import sys
import tempfile

TABLAS = (
    'Usuario', 'Categoria', 'Cupon', 'Direccion', 'Producto',
    'FotoProducto', 'Banner', 'Favorito', 'Pedido', 'ItemPedido',
    'SobreNosotros', 'Pregunta', 'LogAuditoria',
)
FECHAS = {
    'Usuario': ('creadoEn',),
    'Categoria': ('creadoEn',),
    'Cupon': ('fechaVencimiento', 'creadoEn', 'actualizadoEn'),
    'Direccion': ('createdAt', 'updatedAt'),
    'Producto': ('creadoEn', 'actualizadoEn'),
    'Banner': ('subidoEn',),
    'Favorito': ('createdAt',),
    'Pedido': ('creadoEn', 'actualizadoEn'),
    'SobreNosotros': ('actualizadoEn',),
    'Pregunta': ('createdAt', 'updatedAt'),
    'LogAuditoria': ('fechaHora',),
}
BOOLEANOS = {'Banner': ('activo',), 'Cupon': ('activo',), 'Pregunta': ('visible',)}
SERIAL = set(TABLAS) - {'SobreNosotros'}


def cargar_variables(ruta):
    """Lee únicamente variables de despliegue; nunca imprime su contenido."""
    valores = {}
    if ruta.exists():
        for linea in ruta.read_text(encoding='utf-8').splitlines():
            linea = linea.strip()
            if not linea or linea.startswith('#') or '=' not in linea:
                continue
            clave, valor = linea.split('=', 1)
            valores[clave.strip()] = valor.strip().strip('"').strip("'")
    return {k: os.environ.get(k, v) for k, v in valores.items()} | dict(os.environ)


def copiar_seguro(origen, destino):
    # SQLite online backup ofrece una imagen consistente sin editar el archivo del usuario.
    source = sqlite3.connect(f'{origen.as_uri()}?mode=ro&immutable=1', uri=True)
    copy = sqlite3.connect(str(destino))
    try:
        source.backup(copy)
    finally:
        copy.close()
        source.close()


def validar_sqlite(con):
    if con.execute('PRAGMA integrity_check').fetchone()[0] != 'ok':
        raise ValueError('El respaldo SQLite no pasó integrity_check')
    if con.execute('PRAGMA foreign_key_check').fetchall():
        raise ValueError('Se encontraron relaciones rotas en la fuente SQLite')
    tablas_disponibles = {r[0] for r in con.execute("SELECT name FROM sqlite_master WHERE type='table'")}
    if not set(TABLAS).issubset(tablas_disponibles):
        raise ValueError('El respaldo no contiene todas las tablas del esquema: detener y revisar')
    for t in TABLAS:
        n = con.execute(f'SELECT COUNT(*) FROM "{t}"').fetchone()[0]
        print(f'{t}: origen={n}')
    faltantes = con.execute('''SELECT COUNT(*) FROM "Pedido" p
      WHERE NOT EXISTS (SELECT 1 FROM "ItemPedido" i WHERE i."pedidoId" = p."id")''').fetchone()[0]
    if faltantes:
        raise ValueError('Existen pedidos sin ítems; revisar antes de migrar')


def fecha_utc(valor):
    """Convierte fechas Prisma (ms epoch) y DATETIME de SQLite (texto) a UTC.

    SQLite permite fechas textuales (CURRENT_TIMESTAMP) y los DateTime de Prisma
    suelen ser epoch en milisegundos. PostgreSQL guarda timestamps UTC sin zona.
    """
    if isinstance(valor, bool):
        raise ValueError('Fecha de origen con tipo no admitido')
    if isinstance(valor, int):
        # Evitar pérdida de precisión por float para epoch en milisegundos.
        segundos, milisegundos = divmod(valor, 1000)
        fecha = datetime.fromtimestamp(segundos, tz=timezone.utc) + timedelta(milliseconds=milisegundos)
    elif isinstance(valor, float):
        fecha = datetime.fromtimestamp(valor / 1000, tz=timezone.utc)
    elif isinstance(valor, str):
        texto = valor.strip()
        if not texto:
            raise ValueError('Fecha de origen vacía')
        # SQLite CURRENT_TIMESTAMP: AAAA-MM-DD HH:MM:SS[.fracción]
        # ISO 8601: AAAA-MM-DDTHH:MM:SS[.fracción][Z|±HH:MM]
        if not re.fullmatch(r'\d{4}-\d{2}-\d{2}[ T]\d{2}:\d{2}:\d{2}(?:\.\d{1,6})?(?:Z|[+-]\d{2}:\d{2})?', texto):
            raise ValueError('Formato de fecha de origen no admitido')
        fecha = datetime.fromisoformat(texto.replace('Z', '+00:00'))
        if fecha.tzinfo is None:
            fecha = fecha.replace(tzinfo=timezone.utc)
    else:
        raise ValueError('Fecha de origen con tipo no admitido')
    fecha = fecha.astimezone(timezone.utc).replace(tzinfo=None)
    # Prisma usa TIMESTAMP(3) en PostgreSQL: guardar precisión de milisegundos
    # evita diferencias al comprobar si un registro ya existe en el segundo paso.
    return fecha.replace(microsecond=(fecha.microsecond // 1000) * 1000)


def transformar(tabla, registro):
    fila = dict(registro)
    for campo in FECHAS.get(tabla, ()):
        valor = fila.get(campo)
        if valor is not None:
            fila[campo] = fecha_utc(valor)
    for campo in BOOLEANOS.get(tabla, ()):
        if fila.get(campo) is not None:
            fila[campo] = bool(fila[campo])
    return fila


def migrar(con_sqlite, con_pg):
    from psycopg import sql
    with con_pg.transaction():
        with con_pg.cursor() as cur:
            for tabla in TABLAS:
                campos = [fila[1] for fila in con_sqlite.execute(f'PRAGMA table_info("{tabla}")')]
                cur.execute('SELECT column_name FROM information_schema.columns WHERE table_schema = %s AND table_name = %s', ('public', tabla))
                disponibles = {v[0] for v in cur.fetchall()}
                if not set(campos).issubset(disponibles):
                    raise ValueError(f'La tabla {tabla} no coincide con el esquema PostgreSQL; operación cancelada')
                cur.execute(sql.SQL('SELECT COUNT(*) FROM {}').format(sql.Identifier(tabla)))
                antes = cur.fetchone()[0]
                filas = con_sqlite.execute(f'SELECT * FROM "{tabla}" ORDER BY "id"').fetchall()
                insertadas = 0
                for original in filas:
                    registro = transformar(tabla, original)
                    cur.execute(sql.SQL('SELECT {} FROM {} WHERE "id" = %s').format(
                        sql.SQL(', ').join(map(sql.Identifier, campos)), sql.Identifier(tabla)
                    ), (registro['id'],))
                    previo = cur.fetchone()
                    if previo:
                        if any(previo[i] != registro[campo] for i, campo in enumerate(campos)):
                            raise ValueError(f'Conflicto de contenido en {tabla}: se conserva el destino y se cancela toda la transacción')
                        continue
                    cur.execute(sql.SQL('INSERT INTO {} ({}) VALUES ({})').format(
                        sql.Identifier(tabla),
                        sql.SQL(', ').join(map(sql.Identifier, campos)),
                        sql.SQL(', ').join(sql.Placeholder() for _ in campos)
                    ), [registro[c] for c in campos])
                    insertadas += 1
                cur.execute(sql.SQL('SELECT COUNT(*) FROM {}').format(sql.Identifier(tabla)))
                despues = cur.fetchone()[0]
                if despues - antes != insertadas:
                    raise ValueError(f'Diferencia de conteos en {tabla}; se cancela la transacción')
                print(f'{tabla}: antes={antes}; origen={len(filas)}; nuevas={insertadas}; después={despues}')

            # Los IDs originales se conservan. Actualizar el próximo SERIAL evita colisiones.
            for tabla in SERIAL:
                cur.execute('SELECT pg_get_serial_sequence(%s, %s)', (f'public."{tabla}"', 'id'))
                secuencia = cur.fetchone()[0]
                if secuencia:
                    cur.execute(sql.SQL('SELECT MAX("id") FROM {}').format(sql.Identifier(tabla)))
                    mayor = cur.fetchone()[0]
                    cur.execute('SELECT setval(%s, %s, %s)', (secuencia, mayor or 1, bool(mayor)))

            # Control específico de relaciones históricas y de pedido.
            comprobaciones = {
                'pedidos_sin_usuario': '''SELECT COUNT(*) FROM "Pedido" p LEFT JOIN "Usuario" u ON u.id=p."usuarioId" WHERE u.id IS NULL''',
                'items_sin_pedido': '''SELECT COUNT(*) FROM "ItemPedido" i LEFT JOIN "Pedido" p ON p.id=i."pedidoId" WHERE p.id IS NULL''',
                'items_sin_producto': '''SELECT COUNT(*) FROM "ItemPedido" i LEFT JOIN "Producto" p ON p.id=i."productoId" WHERE p.id IS NULL''',
                'pedidos_sin_cupon': '''SELECT COUNT(*) FROM "Pedido" p LEFT JOIN "Cupon" c ON c.id=p."cuponId" WHERE p."cuponId" IS NOT NULL AND c.id IS NULL''',
                'pedidos_sin_direccion': '''SELECT COUNT(*) FROM "Pedido" p LEFT JOIN "Direccion" d ON d.id=p."direccionId" WHERE p."direccionId" IS NOT NULL AND d.id IS NULL''',
                'favoritos_rotos': '''SELECT COUNT(*) FROM "Favorito" f LEFT JOIN "Usuario" u ON u.id=f."usuarioId" LEFT JOIN "Producto" p ON p.id=f."productoId" WHERE u.id IS NULL OR p.id IS NULL''',
            }
            for nombre, consulta in comprobaciones.items():
                cur.execute(consulta)
                cantidad = cur.fetchone()[0]
                print(f'Integridad {nombre}: {cantidad}')
                if cantidad:
                    raise ValueError('Relaciones inconsistentes en PostgreSQL; reversión de transacción')
    print('Transacción completada; el proceso es reejecutable sin duplicados.')


def main():
    parser = argparse.ArgumentParser(description='Migración segura de una copia SQLite a PostgreSQL')
    parser.add_argument('--origen', type=Path, required=True, help='Ruta al .bak autorizado')
    parser.add_argument('--solo-verificar', action='store_true', help='Verificar SQLite sin usar PostgreSQL')
    parser.add_argument('--importar', action='store_true', help='Autoriza explícitamente la importación')
    args = parser.parse_args()
    if not args.origen.is_file():
        parser.error('No existe la base de origen')
    if not args.solo_verificar and not args.importar:
        parser.error('Usa --solo-verificar o --importar')

    with tempfile.TemporaryDirectory(prefix='tupperware-migracion-') as directorio:
        copia = Path(directorio) / 'fuente-copia.db'
        copiar_seguro(args.origen.resolve(), copia)
        con = sqlite3.connect(str(copia))
        try:
            con.row_factory = sqlite3.Row
            validar_sqlite(con)
            if args.solo_verificar:
                # En modo seco debemos recorrer TODOS los registros, no solo contar,
                # para detectar DATETIME textuales antes de tocar PostgreSQL.
                for tabla in TABLAS:
                    verificadas = 0
                    for fila in con.execute(f'SELECT * FROM "{tabla}"'):
                        transformar(tabla, fila)
                        verificadas += 1
                    print(f'{tabla}: transformadas={verificadas}')
                print('Verificación y transformación completadas sobre copia; origen intacto; PostgreSQL sin conexión.')
                return
            try:
                import psycopg
            except ImportError as error:
                raise RuntimeError('Instala dependencias con pip install -r scripts/requirements-migracion.txt') from error
            variables = cargar_variables(Path(__file__).resolve().parents[1] / '.env')
            with psycopg.connect(
                host=variables.get('PGHOST', '127.0.0.1'),
                port=int(variables.get('PGPORT', '5432')),
                user=variables.get('POSTGRES_USER'),
                password=variables.get('POSTGRES_PASSWORD'),
                dbname=variables.get('POSTGRES_DB'),
                autocommit=True,
            ) as destino:
                migrar(con, destino)
        finally:
            con.close()


if __name__ == '__main__':
    try:
        main()
    except Exception as e:
        # Solo imprimir tipo/resumen genérico: ningún dato personal, DSN ni password.
        print(f'Migración abortada: {e}' if isinstance(e, ValueError) else f'Migración abortada: {type(e).__name__} (revisar el entorno y el esquema sin mostrar datos personales)', file=sys.stderr)
        sys.exit(1)
