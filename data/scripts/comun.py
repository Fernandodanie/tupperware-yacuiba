"""Constantes, rutas y utilidades compartidas por el pipeline sintético."""
import csv
from decimal import Decimal, ROUND_HALF_UP
from pathlib import Path
import yaml

BASE = Path(__file__).resolve().parents[1]
CAMPOS = {
    'clientes': ['cliente_id', 'fecha_registro', 'zona', 'canal_captacion', 'rango_edad'],
    'productos': ['producto_id', 'nombre', 'categoria', 'precio_bs'],
    'ventas': ['venta_id', 'pedido_id', 'fecha', 'cliente_id', 'producto_id', 'cantidad', 'precio_unitario_bs',
               'descuento_pct', 'total_linea_bs', 'canal_venta', 'temporada'],
}
TEMPORADAS = {2: 'regreso_a_clases', 3: 'dia_del_padre', 5: 'dia_de_la_madre',
              11: 'navidad', 12: 'navidad'}


def temporada(mes):
    return TEMPORADAS.get(int(mes), 'normal')


def parametros():
    return yaml.safe_load((BASE / 'parametros.yaml').read_text(encoding='utf-8'))


def dinero(valor):
    return str(Decimal(str(valor)).quantize(Decimal('0.01'), rounding=ROUND_HALF_UP))


def total_linea(fila):
    val = Decimal(str(fila['cantidad'])) * Decimal(str(fila['precio_unitario_bs'])) * (
        Decimal('1') - Decimal(str(fila['descuento_pct'])) / Decimal('100'))
    return dinero(val)


def leer_csv(ruta):
    with open(ruta, encoding='utf-8', newline='') as archivo:
        return list(csv.DictReader(archivo))


def guardar_csv(ruta, campos, filas):
    ruta.parent.mkdir(parents=True, exist_ok=True)
    with open(ruta, 'w', encoding='utf-8', newline='') as archivo:
        escritor = csv.DictWriter(archivo, fieldnames=campos, lineterminator='\n')
        escritor.writeheader()
        escritor.writerows(filas)
