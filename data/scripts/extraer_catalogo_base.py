"""Obtiene SOLO porcentajes de descuento de Cupon, sobre una copia SQLite temporal.

No consulta ni utiliza tablas de usuarios, pedidos, productos ni categorías. El
catálogo sintético de metadatos/catalogo_base.csv es manual e independiente.
"""
import argparse
import sqlite3
import tempfile
from pathlib import Path

from comun import BASE

PERMITIDAS = frozenset({'Cupon'})


def _autorizar(accion, arg1, arg2, bd, trigger):
    if accion == sqlite3.SQLITE_READ and arg1 not in PERMITIDAS:
        return sqlite3.SQLITE_DENY
    return sqlite3.SQLITE_OK


def extraer(origen, destino=None):
    origen = Path(origen)
    salida = Path(destino) if destino else BASE / 'metadatos'
    salida.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='descuentos-copia-') as temporal:
        copia = Path(temporal) / 'descuentos-copia.db'
        # Una instantánea consistente; el archivo original se abre exclusivamente en lectura.
        with sqlite3.connect(f'{origen.resolve().as_uri()}?mode=ro', uri=True) as lectura:
            with sqlite3.connect(copia) as escritor:
                lectura.backup(escritor)
        with sqlite3.connect(f'{copia.as_uri()}?mode=ro', uri=True) as conn:
            conn.set_authorizer(_autorizar)
            descuentos = conn.execute('SELECT "porcentajeDescuento", "activo" FROM "Cupon"').fetchall()
    # Solo porcentajes, nunca códigos, fechas, usuarios ni otros atributos.
    activos = sorted(set(int(round(d)) for d, activo in descuentos if activo and d is not None and 0 < d < 100))
    (salida / 'descuentos_base.txt').write_text(','.join(map(str, activos)) + '\n', encoding='utf-8')
    return len(activos)


def main():
    cli = argparse.ArgumentParser(description='Extrae SOLO porcentajes de descuento del respaldo QA')
    cli.add_argument('--sqlite', type=Path, required=True, help='SQLite local fuera de Git')
    cli.add_argument('--salida', type=Path, default=None)
    args = cli.parse_args()
    cantidad = extraer(args.sqlite, args.salida)
    print(f'Porcentajes distintos habilitados: {cantidad}. El origen permanece intacto.')


if __name__ == '__main__':
    main()
