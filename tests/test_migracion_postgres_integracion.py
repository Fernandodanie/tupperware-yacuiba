"""Integración real SQLite legacy -> PostgreSQL, dos veces, sin datos personales.

Requiere un PostgreSQL de PRUEBAS VACÍO con nombre que termine en '_test':
  TUPPERWARE_TEST_PG_DSN='postgresql://.../tupperware_migracion_test' \
    python -m unittest discover -s tests -p 'test_migracion_postgres_integracion.py' -v

No hace DROP ni TRUNCATE; se niega a usar bases de producción o con tablas existentes.
"""
import importlib.util
import os
from pathlib import Path
import sqlite3
import tempfile
import unittest
from urllib.parse import urlparse

from test_migracion_sqlite import RAIZ, construir_fixture, modulo

try:
    import psycopg
    from psycopg import sql
except ImportError:
    psycopg = None
    sql = None


@unittest.skipUnless(psycopg and os.environ.get('TUPPERWARE_TEST_PG_DSN'),
                     'Integración pendiente: instalar psycopg y configurar TUPPERWARE_TEST_PG_DSN')
class TestMigracionPostgresReal(unittest.TestCase):
    def test_doble_importacion_relaciones_y_secuencias(self):
        dsn = os.environ['TUPPERWARE_TEST_PG_DSN']
        db = urlparse(dsn).path.lstrip('/')
        if not db.endswith('_test'):
            self.fail('Por seguridad, la base PostgreSQL de pruebas debe terminar en _test')
        with tempfile.TemporaryDirectory(prefix='tupperware-integracion-pg-') as directorio:
            ruta = Path(directorio) / 'legacy.db'
            construir_fixture(ruta)
            with sqlite3.connect(str(ruta)) as origen, psycopg.connect(dsn, autocommit=True) as destino:
                origen.row_factory = sqlite3.Row
                modulo.validar_sqlite(origen)
                with destino.cursor() as cur:
                    cur.execute("SELECT COUNT(*) FROM information_schema.tables WHERE table_schema='public' AND table_type='BASE TABLE'")
                    if cur.fetchone()[0]:
                        self.fail('La base de pruebas no está vacía; no se modifica')
                    cur.execute((RAIZ / 'backend/prisma/migrations/20261112000000_postgres_initial/migration.sql').read_text())

                # Ejecutar el MISMO importador dos veces en PostgreSQL real.
                modulo.migrar(origen, destino)
                def conteos():
                    with destino.cursor() as cur:
                        respuesta = {}
                        for tabla in modulo.TABLAS:
                            cur.execute(sql.SQL('SELECT COUNT(*) FROM {}').format(sql.Identifier(tabla)))
                            respuesta[tabla] = cur.fetchone()[0]
                        return respuesta

                primer = conteos()
                modulo.migrar(origen, destino)
                segundo = conteos()
                self.assertEqual(primero, segundo, 'La segunda importación creó duplicados')
                for tabla, total in segundo.items():
                    self.assertEqual(total, origen.execute(f'SELECT COUNT(*) FROM "{tabla}"').fetchone()[0],
                                     f'Conteo distinto en {tabla}')

                with destino.cursor() as cur:
                    for tabla in modulo.SERIAL:
                        cur.execute(sql.SQL('SELECT MAX("id") FROM {}').format(sql.Identifier(tabla)))
                        maximo = cur.fetchone()[0]
                        cur.execute('SELECT pg_get_serial_sequence(%s, %s)', (f'public."{tabla}"', 'id'))
                        secuencia = cur.fetchone()[0]
                        self.assertIsNotNone(secuencia, f'No hay serial para {tabla}')
                        cur.execute('SELECT nextval(%s)', (secuencia,))
                        siguiente = cur.fetchone()[0]
                        self.assertGreater(siguiente, maximo if maximo is not None else 0,
                                           f'Se colisionaría el próximo id en {tabla}')
                    cur.execute('''SELECT COUNT(*) FROM "Pedido" p JOIN "ItemPedido" i ON i."pedidoId"=p.id
                              JOIN "Cupon" c ON c.id=p."cuponId"
                              JOIN "Direccion" d ON d.id=p."direccionId"''')
                    self.assertEqual(cur.fetchone()[0], 1)
                    cur.execute('''SELECT COUNT(*) FROM "Favorito" f JOIN "Usuario" u ON u.id=f."usuarioId"
                              JOIN "Producto" p ON p.id=f."productoId"''')
                    self.assertEqual(cur.fetchone()[0], 1)


if __name__ == '__main__':
    unittest.main()
