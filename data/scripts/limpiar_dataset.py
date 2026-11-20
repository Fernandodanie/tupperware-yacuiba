"""Detecta defectos por reglas, sin consultar el manifiesto de inyección.

Política segura para errores irrecuperables: excluir únicamente la línea de venta
con cantidad o precio atípico, dejando constancia; jamás inventar el valor original.
Se validan todos los resultados antes del intercambio de directorios procesados.
"""
import argparse
from collections import Counter
from datetime import date, datetime
from decimal import Decimal, InvalidOperation
import json
import os
from pathlib import Path
import shutil
import tempfile

from comun import BASE, CAMPOS, dinero, guardar_csv, leer_csv, parametros, temporada, total_linea

CAMPOS_LOG = ['evento_id', 'tipo', 'archivo', 'registro_id', 'campo', 'antes', 'despues', 'accion']
CAMPOS_MENSUALES = ['periodo', 'ventas_bs', 'pedidos', 'lineas', 'unidades', 'clientes_activos',
                   'ticket_promedio_bs', 'temporada']
CAMPOS_MENSUALES_CAT = ['periodo', 'categoria', 'ventas_bs', 'unidades']
CATEGORIAS = ('conservacion', 'cocina', 'loncheras', 'botellas', 'servir')


def fecha_iso(valor):
    """Devuelve ISO YYYY-MM-DD para fechas reconocibles, o falla explícitamente."""
    valor = str(valor).strip()
    for formato in ('%Y-%m-%d', '%d/%m/%Y', '%d-%m-%Y', '%Y/%m/%d'):
        try:
            return datetime.strptime(valor, formato).date().isoformat()
        except ValueError:
            pass
    try:
        return datetime.fromisoformat(valor.replace('Z', '+00:00')).date().isoformat()
    except ValueError as exc:
        raise ValueError('Fecha no interpretable en raw') from exc


def series_mensuales(ventas, productos):
    """Calcula dos CSV completos en memoria; no escribe en processed/."""
    by_prod = {p['producto_id']: p['categoria'] for p in productos}
    cats = sorted(set(by_prod.values()))
    meses = sorted({v['fecha'][:7] for v in ventas})
    if len(meses) != 36:
        raise ValueError('La serie no cubre los 36 meses requeridos')
    mensual, categoria = [], []
    for periodo in meses:
        sel = [v for v in ventas if v['fecha'].startswith(periodo)]
        pedidos = {v['pedido_id'] for v in sel}
        subtotal = sum((Decimal(v['total_linea_bs']) for v in sel), Decimal(0))
        mensual.append({'periodo': periodo, 'ventas_bs': dinero(subtotal), 'pedidos': len(pedidos),
                        'lineas': len(sel), 'unidades': sum(int(v['cantidad']) for v in sel),
                        'clientes_activos': len({v['cliente_id'] for v in sel}),
                        'ticket_promedio_bs': dinero(subtotal / len(pedidos)),
                        'temporada': temporada(int(periodo[5:7]))})
        for cat in cats:
            grupo = [v for v in sel if by_prod[v['producto_id']] == cat]
            categoria.append({'periodo': periodo, 'categoria': cat,
                              'ventas_bs': dinero(sum((Decimal(v['total_linea_bs']) for v in grupo), Decimal(0))),
                              'unidades': sum(int(v['cantidad']) for v in grupo)})
    return mensual, categoria


def _guardar_texto_atomico(destino, texto):
    destino.parent.mkdir(parents=True, exist_ok=True)
    fd, nombre = tempfile.mkstemp(prefix='.' + destino.name + '-', dir=destino.parent)
    try:
        with os.fdopen(fd, 'w', encoding='utf-8', newline='') as archivo:
            archivo.write(texto)
        os.replace(nombre, destino)
    finally:
        if os.path.exists(nombre):
            os.unlink(nombre)


def _csv_como_texto(campos, filas):
    import csv
    import io
    salida = io.StringIO(newline='')
    escritor = csv.DictWriter(salida, fieldnames=campos, lineterminator='\n')
    escritor.writeheader()
    escritor.writerows(filas)
    return salida.getvalue()


def limpiar(raw_dir=None, output_dir=None, reports_dir=None):
    raw = Path(raw_dir) if raw_dir else BASE / 'raw'
    salida = Path(output_dir) if output_dir else BASE / 'processed'
    reportes = Path(reports_dir) if reports_dir else BASE / 'reports'
    config = parametros()
    politica = config['limpieza']
    productos_base = {p['producto_id']: p for p in leer_csv(BASE / 'metadatos/catalogo_base.csv')}
    clientes = leer_csv(raw / 'clientes.csv')
    productos = leer_csv(raw / 'productos.csv')
    ventas_raw = leer_csv(raw / 'ventas.csv')
    eventos = []

    def registrar(tipo, archivo, id_fila, campo, antes, despues, accion):
        eventos.append({'evento_id': f'L{len(eventos) + 1:05d}', 'tipo': tipo,
                        'archivo': archivo, 'registro_id': str(id_fila), 'campo': campo,
                        'antes': str(antes), 'despues': str(despues), 'accion': accion})

    for c in clientes:
        if not c['zona'].strip():
            anterior = c['zona']
            c['zona'] = politica['zona_sin_dato']
            registrar('zona_vacia', 'clientes.csv', c['cliente_id'], 'zona', anterior,
                     c['zona'], 'imputacion_sin_especificar')

    for p in productos:
        cat_raw = p['categoria']
        cat = cat_raw.strip().lower()
        if cat not in CATEGORIAS:
            raise ValueError('Categoría desconocida: no se puede inferir sin catálogo')
        if cat != cat_raw:
            p['categoria'] = cat
            registrar('categoria_variante', 'productos.csv', p['producto_id'],
                     'categoria', cat_raw, cat, 'normalizacion_categoria')
        if p['producto_id'] not in productos_base:
            raise ValueError('Producto sin precio base; no se extrapola')

    # Primero se descartan duplicados exactos por ID. Un conflicto de igual ID y
    # distinto contenido es error grave y nunca se resuelve arbitrariamente.
    originales_por_id = {}
    ventas_unicas = []
    for fila in ventas_raw:
        venta_id = fila['venta_id']
        if venta_id in originales_por_id:
            if fila != originales_por_id[venta_id]:
                raise ValueError('IDs repetidos con contenido diferente; resolución manual')
            registrar('duplicado_exacto', 'ventas.csv', venta_id, 'fila',
                     'dos_ocurrencias', 'una_ocurrencia', 'eliminacion_duplicado')
        else:
            originales_por_id[venta_id] = fila.copy()
            ventas_unicas.append(fila)

    primer_mes = date.fromisoformat(config['periodo']['inicio'])
    ultima_fecha = date.fromisoformat(config['periodo']['fin'])
    incremento = Decimal(str(config['volumen']['incremento_precio_mensual']))
    minimo = Decimal(str(politica['precio_minimo_relativo_catalogo']))
    maximo = Decimal(str(politica['precio_maximo_relativo_catalogo']))
    cant_max = int(politica['cantidad_maxima_admisible'])
    ventas = []
    for fila in ventas_unicas:
        venta_id = fila['venta_id']
        fecha_original = fila['fecha']
        fecha = fecha_iso(fecha_original)
        if fecha != fecha_original:
            fila['fecha'] = fecha
            registrar('fecha_formato', 'ventas.csv', venta_id, 'fecha', fecha_original,
                     fecha, 'normalizacion_iso')
        f = date.fromisoformat(fecha)
        if not primer_mes <= f <= ultima_fecha:
            raise ValueError('Fecha fuera de la ventana declarada')
        if fila['producto_id'] not in productos_base:
            raise ValueError('Producto sin precio base para revisar atípicos')
        try:
            cantidad = int(fila['cantidad'])
            precio = Decimal(fila['precio_unitario_bs'])
        except (ValueError, InvalidOperation) as exc:
            raise ValueError('Cantidad o precio no interpretable') from exc
        if not 1 <= cantidad <= cant_max:
            registrar('cantidad_atipica', 'ventas.csv', venta_id, 'cantidad',
                     fila['cantidad'], 'EXCLUIDA', 'excluir_linea_no_reconstruible')
            continue
        mes_idx = (f.year-primer_mes.year)*12 + (f.month-primer_mes.month)
        total_meses = (ultima_fecha.year-primer_mes.year)*12 + ultima_fecha.month-primer_mes.month
        precio_esperado = Decimal(dinero(Decimal(productos_base[fila['producto_id']]['precio_bs']) *
                                         (Decimal(1) + incremento) ** (mes_idx-total_meses)))
        # Compara con el precio histórico esperado, no con el precio de 2026.
        if not precio_esperado*minimo <= precio <= precio_esperado*maximo:
            registrar('precio_atipico', 'ventas.csv', venta_id, 'precio_unitario_bs',
                     fila['precio_unitario_bs'], 'EXCLUIDA', 'excluir_linea_no_reconstruible')
            continue
        calculado = total_linea(fila)
        if Decimal(fila['total_linea_bs']) != Decimal(calculado):
            anterior = fila['total_linea_bs']
            fila['total_linea_bs'] = calculado
            registrar('total_incorrecto', 'ventas.csv', venta_id, 'total_linea_bs',
                     anterior, calculado, 'recalculo_total')
        ventas.append(fila)

    mensual, mensual_cat = series_mensuales(ventas, productos)
    resumen = {'detectados': len(eventos), 'corregidos': len(eventos),
               'por_tipo': dict(sorted(Counter(x['tipo'] for x in eventos).items())),
               'ventas_raw': len(ventas_raw), 'ventas_processed': len(ventas),
               'lineas_excluidas_por_atipicos': sum(x['despues'] == 'EXCLUIDA' for x in eventos),
               'politica_atipicos': politica['politica_atipicos']}

    # Todas las salidas processed se escriben PRIMERO en un directorio paralelo.
    # Si falla la validación, no se toca ningún archivo del directorio vigente.
    salida.parent.mkdir(parents=True, exist_ok=True)
    temporal = Path(tempfile.mkdtemp(prefix='.processed-candidato-', dir=salida.parent))
    try:
        for nombre, filas in [('clientes', clientes), ('productos', productos), ('ventas', ventas)]:
            guardar_csv(temporal / f'{nombre}.csv', CAMPOS[nombre], filas)
        guardar_csv(temporal / 'serie_mensual.csv', CAMPOS_MENSUALES, mensual)
        guardar_csv(temporal / 'serie_mensual_categoria.csv', CAMPOS_MENSUALES_CAT, mensual_cat)
        # El validador reconoce el mismo esquema que se entregará a la Etapa 5.
        # Para pruebas externas de falla no se hace una validación parcial.
        from validar_dataset import validar
        fallos = validar(temporal)
        if fallos:
            raise ValueError('Los CSV candidatos no cumplen el contrato: ' + '; '.join(fallos[:4]))
        copia_anterior = None
        if salida.exists():
            copia_anterior = Path(tempfile.mkdtemp(prefix='.processed-viejo-', dir=salida.parent))
            copia_anterior.rmdir()
            os.replace(salida, copia_anterior)
        try:
            os.replace(temporal, salida)
        except Exception:
            if copia_anterior is not None:
                os.replace(copia_anterior, salida)
            raise
        if copia_anterior is not None:
            shutil.rmtree(copia_anterior)
    finally:
        if temporal.exists():
            shutil.rmtree(temporal)

    _guardar_texto_atomico(reportes / 'log-limpieza.csv', _csv_como_texto(CAMPOS_LOG, eventos))
    _guardar_texto_atomico(reportes / 'resumen_limpieza.json',
                           json.dumps(resumen, ensure_ascii=False, indent=2) + '\n')
    print(json.dumps(resumen, ensure_ascii=False))
    return resumen


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description='Limpia con reglas, sin acceso al manifiesto')
    parser.add_argument('--raw', type=Path, default=None)
    parser.add_argument('--processed', type=Path, default=None)
    parser.add_argument('--reports', type=Path, default=None)
    args = parser.parse_args()
    limpiar(args.raw, args.processed, args.reports)
