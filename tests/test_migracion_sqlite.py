"""Pruebas sin PostgreSQL para fechas y SQLite creada con migraciones legacy."""
from datetime import datetime
import hashlib
import importlib.util
from pathlib import Path
import sqlite3
import subprocess
import sys
import tempfile
import unittest

RAIZ = Path(__file__).resolve().parents[1]
SCRIPT = RAIZ / 'scripts/migrar-sqlite-a-postgres.py'
SPEC = importlib.util.spec_from_file_location('importador_tupperware', SCRIPT)
modulo = importlib.util.module_from_spec(SPEC)
SPEC.loader.exec_module(modulo)


def construir_fixture(ruta):
    """Reconstruye el esquema original aplicando las 9 migraciones SQLite históricas."""
    migraciones = sorted((RAIZ / 'backend/prisma/legacy-sqlite-migrations').glob('*/migration.sql'))
    assert len(migraciones) == 9
    con = sqlite3.connect(ruta)
    try:
        con.execute('PRAGMA foreign_keys = ON')
        for migracion in migraciones:
            con.executescript(migracion.read_text(encoding='utf-8'))
        # Datos exclusivamente sintéticos, no se mezclan con el backup del negocio.
        instante = 1780000000123  # milisegundos UTC
        con.execute('INSERT INTO "Usuario" ("id","nombre","telefono","password","rol","creadoEn") VALUES (?,?,?,?,?,?)', (7, 'Usuario de prueba', '0000000007', 'hash-falso', 'ADMIN', instante))
        con.execute('INSERT INTO "Usuario" ("id","nombre","telefono","password","rol","creadoEn") VALUES (?,?,?,?,?,?)', (11, 'Cliente sintético', '0000000011', 'hash-falso', 'CLIENTE', instante))
        con.execute('INSERT INTO "Categoria" ("id","nombre","creadoEn") VALUES (?,?,?)', (15, 'Categoría sintética', instante))
        con.execute('INSERT INTO "Cupon" ("id","codigo","porcentajeDescuento","creadoEn","actualizadoEn") VALUES (?,?,?,?,?)', (9,'CUPON-FICTICIO',5,instante,instante))
        con.execute('INSERT INTO "Direccion" ("id","usuarioId","alias","calle","referencia","zona","createdAt","updatedAt") VALUES (?,?,?,?,?,?,?,?)', (19,11,'Prueba','Calle ficticia','ninguna','Prueba',instante,instante))
        con.execute('INSERT INTO "Producto" ("id","nombre","descripcion","precio","categoriaId","creadoPor","creadoEn","actualizadoEn") VALUES (?,?,?,?,?,?,?,?)', (21,'Producto sintético','Ejemplo',15.5,15,7,instante,instante))
        con.execute('INSERT INTO "FotoProducto" ("id","productoId","url") VALUES (?,?,?)', (25,21,'/uploads/productos/ejemplo.jpg'))
        con.execute('INSERT INTO "Banner" ("id","imagenUrl","subidoPor","subidoEn") VALUES (?,?,?,?)', (31,'/uploads/banner/ejemplo.jpg',7,instante))
        con.execute('INSERT INTO "Favorito" ("id","usuarioId","productoId","createdAt") VALUES (?,?,?,?)', (33,11,21,instante))
        con.execute('INSERT INTO "Pedido" ("id","usuarioId","nombreCliente","telefono","direccionId","cuponId","total","creadoEn","actualizadoEn") VALUES (?,?,?,?,?,?,?,?,?)', (42,11,'Cliente sintético','0000000011',19,9,15.5,instante,instante))
        con.execute('INSERT INTO "ItemPedido" ("id","pedidoId","productoId","productoNombre","cantidad","precioUnitario","subtotal") VALUES (?,?,?,?,?,?,?)', (53,42,21,'Producto sintético',1,15.5,15.5))
        con.execute('INSERT INTO "Pregunta" ("id","pregunta","respuesta","createdAt","updatedAt") VALUES (?,?,?,?,?)', (63,'¿Ejemplo?','Sí',instante,instante))
        con.execute('INSERT INTO "LogAuditoria" ("id","accion","entidad","detalle","fechaHora") VALUES (?,?,?,?,?)', (79,'PRUEBA','TEST','Registro de prueba',instante))
        # SobreNosotros ya se insertó por CURRENT_TIMESTAMP desde su migración.
        con.commit()
    finally:
        con.close()


class TestImportacionSQLite(unittest.TestCase):
    def test_fechas_sqlite_y_iso(self):
        casos = [
            (1780000000123, 123000),
            ('2026-08-03 09:22:49', 0),
            ('2026-08-03 09:22:49.123456', 123000),
            ('2026-08-03T09:22:49Z', 0),
            ('2026-08-03T09:22:49.123Z', 123000),
            ('2026-08-03 10:22:49+01:00', 0),
        ]
        for valor, micro in casos:
            with self.subTest(valor=valor):
                fecha = modulo.fecha_utc(valor)
                self.assertIsInstance(fecha, datetime)
                self.assertIsNone(fecha.tzinfo)
                self.assertEqual(fecha.microsecond, micro)
        self.assertEqual(modulo.fecha_utc('2026-08-03 10:22:49+01:00'),
                         modulo.fecha_utc('2026-08-03 09:22:49Z'))
        for invalida in ('no es una fecha', '', True, 7 + 0j):
            with self.subTest(invalida=type(invalida).__name__):
                with self.assertRaises(ValueError):
                    modulo.fecha_utc(invalida)

    def test_legacy_con_current_timestamp_y_solo_verificar_no_modifica(self):
        with tempfile.TemporaryDirectory(prefix='tupperware-sqlite-fixture-') as t:
            origen = Path(t) / 'fixture.db'
            construir_fixture(origen)
            con = sqlite3.connect(origen)
            try:
                self.assertEqual(con.execute('SELECT typeof("actualizadoEn") FROM "SobreNosotros"').fetchone()[0], 'text')
                self.assertEqual(con.execute('PRAGMA integrity_check').fetchone()[0], 'ok')
                self.assertEqual(con.execute('PRAGMA foreign_key_check').fetchall(), [])
            finally:
                con.close()
            sha_antes = hashlib.sha256(origen.read_bytes()).hexdigest()
            run = subprocess.run([sys.executable, str(SCRIPT), '--origen', str(origen), '--solo-verificar'],
                                 capture_output=True, text=True)
            self.assertEqual(run.returncode, 0, f'Falló --solo-verificar en fixture legacy: {run.stderr}')
            self.assertIn('SobreNosotros: transformadas=1',run.stdout)
            self.assertIn('ItemPedido: transformadas=1', run.stdout)
            self.assertEqual(hashlib.sha256(origen.read_bytes()).hexdigest(), sha_antes)

    def test_solo_verificar_detecta_fecha_invalida_en_fila(self):
        with tempfile.TemporaryDirectory(prefix='tupperware-sqlite-fixture-') as t:
            origen = Path(t) / 'fixture.db'
            construir_fixture(origen)
            con = sqlite3.connect(origen)
            try:
                con.execute('UPDATE "SobreNosotros" SET "actualizadoEn"=? WHERE "id"=1', ('FECHA-INVALIDA',))
                con.commit()
            finally:
                con.close()
            run = subprocess.run([sys.executable, str(SCRIPT), '--origen', str(origen), '--solo-verificar'],
                                 capture_output=True, text=True)
            self.assertNotEqual(run.returncode, 0)
            self.assertIn('Migración abortada:', run.stderr)


if __name__ == '__main__':
    unittest.main()
