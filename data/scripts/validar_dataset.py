"""Validador estricto de los contratos 7.2/7.3 y series derivadas. No altera datos."""
import argparse
import calendar
import csv
from collections import Counter, defaultdict
from datetime import date
from decimal import Decimal, InvalidOperation
from pathlib import Path

from comun import BASE, CAMPOS, parametros, temporada, total_linea, leer_csv


def validar(carpeta=None, revisar_series=True):
    base = Path(carpeta) if carpeta else BASE / 'processed'
    cfg = parametros()
    desde = date.fromisoformat(cfg['periodo']['inicio'])
    hasta = date.fromisoformat(cfg['periodo']['fin'])
    web_desde = date.fromisoformat(cfg['periodo']['fecha_inicio_web'])
    inicio_id = cfg['identificadores']['inicio']
    fallos = []

    def exigir(condicion, mensaje):
        if not condicion:
            fallos.append(mensaje)

    datos = {}
    for nombre, campos in CAMPOS.items():
        ruta = base / (nombre + '.csv')
        if not ruta.is_file():
            fallos.append(f'Falta {ruta}')
            continue
        with ruta.open(encoding='utf-8', newline='') as file:
            lector = csv.DictReader(file)
            exigir(lector.fieldnames == campos, f'{nombre}: columnas u orden distintos')
            datos[nombre] = list(lector)
    if len(datos) != len(CAMPOS):
        return fallos

    def id_entero(s, entidad, campo):
        try:
            valor = int(s)
            exigir(str(valor) == s and valor >= inicio_id, f'{entidad}: {campo} inválido o menor que {inicio_id}')
            return valor
        except (ValueError, TypeError):
            fallos.append(f'{entidad}: {campo} no es entero')
            return -1

    def fecha_iso(s, entidad):
        try:
            fecha = date.fromisoformat(s)
            exigir(s == fecha.isoformat(), f'{entidad}: fecha no ISO')
            exigir(desde <= fecha <= hasta, f'{entidad}: fecha fuera de 36 meses')
            return fecha
        except (ValueError, TypeError):
            fallos.append(f'{entidad}: fecha no válida')
            return None

    def decimal(s, entidad, campo, escala=True):
        try:
            valor = Decimal(s)
            exigir(valor.is_finite(), f'{entidad}: {campo} no es finito')
            if escala:
                exigir(valor.as_tuple().exponent == -2, f'{entidad}: {campo} exige 2 decimales')
            return valor
        except (ValueError, InvalidOperation, TypeError):
            fallos.append(f'{entidad}: {campo} inválido')
            return Decimal('-999')

    ids = {}
    for nombre, id_col in [('clientes', 'cliente_id'), ('productos', 'producto_id'),
                            ('ventas', 'venta_id')]:
        ids[nombre] = [id_entero(f.get(id_col, ''), nombre, id_col) for f in datos[nombre]]
        exigir(len(ids[nombre]) == len(set(ids[nombre])), f'{nombre}: IDs duplicados')
    clientes = {}
    captaciones = {'whatsapp', 'recomendacion', 'redes', 'presencial'}
    zonas = set(cfg['zonas_genericas']) | {'Sin especificar'}
    for c in datos['clientes']:
        cid = c.get('cliente_id', '')
        exigir(bool(c.get('zona')) and c['zona'] in zonas, 'clientes: zona vacía/no permitida')
        exigir(c.get('canal_captacion') in captaciones, 'clientes: canal captación incorrecto')
        exigir(bool(c.get('rango_edad')), 'clientes: rango edad vacío')
        clientes[cid] = fecha_iso(c.get('fecha_registro', ''), 'clientes')
    productos = {}
    cats = {'conservacion', 'cocina', 'loncheras', 'botellas', 'servir'}
    exigir(len(cats) == 5, 'No hay 5 categorías canónicas')
    for p in datos['productos']:
        exigir(bool(p.get('nombre')), 'productos: nombre vacío')
        exigir(p.get('categoria') in cats, 'productos: categoría fuera de las 5 sintéticas')
        exigir(decimal(p.get('precio_bs', ''), 'productos', 'precio_bs') > 0, 'productos: precio no positivo')
        productos[p.get('producto_id')] = p
    pedidos = {}
    periodos = Counter()
    por_categoria = defaultdict(lambda: [Decimal('0'), 0])
    sumas_mes = defaultdict(lambda: {'total': Decimal('0'), 'lineas': 0, 'unidades': 0,
                                    'clientes': set(), 'pedidos': set()})
    for v in datos['ventas']:
        vid = v.get('venta_id', '')
        pid = id_entero(v.get('pedido_id', ''), 'ventas', 'pedido_id')
        cid = v.get('cliente_id', '')
        prod_id = v.get('producto_id', '')
        exigir(cid in clientes, 'ventas: cliente_id sin FK')
        exigir(prod_id in productos, 'ventas: producto_id sin FK')
        f = fecha_iso(v.get('fecha', ''), 'ventas')
        if f and cid in clientes and clientes[cid]:
            exigir(f >= clientes[cid], 'ventas: fecha antes del registro de cliente')
        try:
            cantidad = int(v.get('cantidad', ''))
            exigir(str(cantidad) == v['cantidad'] and 1 <= cantidad <= 4, 'ventas: cantidad fuera de rango')
        except (ValueError, TypeError):
            cantidad = 0
            fallos.append('ventas: cantidad inválida')
        precio = decimal(v.get('precio_unitario_bs', ''), 'ventas', 'precio_unitario_bs')
        total = decimal(v.get('total_linea_bs', ''), 'ventas', 'total_linea_bs')
        descuento = decimal(v.get('descuento_pct', ''), 'ventas', 'descuento_pct', escala=False)
        exigir(precio > 0 and total >= 0, 'ventas: importes inválidos')
        exigir(0 <= descuento <= 100, 'ventas: descuento_pct fuera de 0..100')
        if precio > 0 and 0 <= descuento <= 100 and cantidad > 0:
            try:
                exigir(abs(total - Decimal(total_linea(v))) <= Decimal('0.01'), 'ventas: total_linea_bs no coincide')
            except (ValueError, InvalidOperation):
                fallos.append('ventas: total_linea_bs no coincide')
        exigir(v.get('canal_venta') in {'whatsapp', 'presencial', 'web'}, 'ventas: canal_venta incorrecto')
        if f:
            exigir(v.get('temporada') == temporada(f.month), 'ventas: temporada fuera de contrato')
            exigir(v['canal_venta'] != 'web' or f >= web_desde, 'ventas: canal_venta web antes de 2026-06-07')
            periodo = f.strftime('%Y-%m')
            periodos[periodo] += 1
            resumen = sumas_mes[periodo]
            resumen['total'] += total; resumen['lineas'] += 1; resumen['unidades'] += cantidad
            resumen['clientes'].add(cid); resumen['pedidos'].add(pid)
            if prod_id in productos:
                resumen_cat = por_categoria[(periodo, productos[prod_id]['categoria'])]
                resumen_cat[0] += total; resumen_cat[1] += cantidad
        firma = (cid, v.get('fecha'), v.get('canal_venta'), v.get('descuento_pct'))
        if pid in pedidos:
            exigir(firma == pedidos[pid], 'ventas: pedido con cliente/fecha/canal/descuento inconsistente')
        else:
            pedidos[pid] = firma
    exigir(len(periodos) == 36, 'ventas: no hay 36 meses completos')
    exigir(sorted(periodos)[0] == '2023-11' and sorted(periodos)[-1] == '2026-10', 'ventas: ventana mensual incorrecta')
    exigir(250 <= len(clientes) <= 400, 'clientes: volumen fuera de 250..400')
    exigir(2000 <= len(pedidos) <= 3000, 'pedidos: volumen fuera de 2000..3000')
    exigir(30 <= len(productos) <= 40, 'productos: volumen fuera de 30..40')
    exigir(1.65 <= len(datos['ventas']) / max(1, len(pedidos)) <= 1.95, 'ventas: líneas promedio fuera de rango')

    if revisar_series:
        ruta = base / 'serie_mensual.csv'
        ruta_cat = base / 'serie_mensual_categoria.csv'
        if not ruta.exists() or not ruta_cat.exists():
            fallos.append('Faltan series mensuales derivadas')
        else:
            mensual = leer_csv(ruta)
            categoria = leer_csv(ruta_cat)
            exigir(len(mensual) == 36, 'serie_mensual: longitud incorrecta')
            exigir(len(categoria) == 36 * len(cats), 'serie_mensual_categoria: longitud incorrecta')
            for fila in mensual:
                periodo = fila['periodo']
                if periodo not in sumas_mes:
                    fallos.append('serie_mensual: periodo no existe'); continue
                esperado = sumas_mes[periodo]
                exigir(abs(decimal(fila['ventas_bs'], 'serie', 'ventas_bs') - esperado['total']) <= Decimal('0.01'), 'serie_mensual: ventas inconsistente')
                for col, numero in [('pedidos', len(esperado['pedidos'])), ('lineas', esperado['lineas']),
                                    ('unidades', esperado['unidades']), ('clientes_activos', len(esperado['clientes']))]:
                    exigir(fila[col] == str(numero), f'serie_mensual: {col} inconsistente')
                exigir(fila['temporada'] == temporada(int(periodo[-2:])), 'serie_mensual: temporada incorrecta')
                exigir(abs(decimal(fila['ticket_promedio_bs'], 'serie', 'ticket_promedio_bs') -
                           esperado['total'] / max(1, len(esperado['pedidos']))) <= Decimal('0.01'), 'serie_mensual: ticket promedio inconsistente')
            for fila in categoria:
                total_cat, unidades_cat = por_categoria[(fila['periodo'], fila['categoria'])]
                exigir(abs(decimal(fila['ventas_bs'], 'serie', 'ventas_bs') - total_cat) <= Decimal('0.01'), 'serie_mensual_categoria: ventas incorrectas')
                exigir(fila['unidades'] == str(unidades_cat), 'serie_mensual_categoria: unidades incorrectas')
    return sorted(set(fallos))


if __name__ == '__main__':
    parser = argparse.ArgumentParser()
    parser.add_argument('--carpeta', type=Path, default=None)
    parser.add_argument('--sin-series', action='store_true')
    args = parser.parse_args()
    errores = validar(args.carpeta, not args.sin_series)
    if errores:
        print('Validación FALLIDA:')
        for error in errores:
            print(' - ' + error)
        raise SystemExit(1)
    print('Validación APROBADA: contratos, tipos, IDs, llaves, importes, fechas, descuentos, canales y series')
