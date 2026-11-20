"""Genera CSV sintéticos deterministas, conservando los contratos del proyecto."""
import argparse
import calendar
from collections import Counter
from datetime import date, timedelta
from decimal import Decimal
import json
import random

from comun import BASE, CAMPOS, dinero, guardar_csv, leer_csv, parametros, temporada, total_linea

CATEGORIAS_CANONICAS = ('conservacion', 'cocina', 'loncheras', 'botellas', 'servir')


def elegir_ponderado(rng, opciones, pesos):
    return rng.choices(opciones, weights=pesos, k=1)[0]


def todos_meses(inicio, fin):
    return [(y, m) for y in range(inicio.year, fin.year + 1) for m in range(1, 13)
            if (y, m) >= (inicio.year, inicio.month) and (y, m) <= (fin.year, fin.month)]


def generar(seed=42):
    rng = random.Random(seed)
    conf = parametros()
    inicio = date.fromisoformat(conf['periodo']['inicio'])
    fin = date.fromisoformat(conf['periodo']['fin'])
    inicio_web = date.fromisoformat(conf['periodo']['fecha_inicio_web'])
    primer_id = int(conf['identificadores']['inicio'])
    meses = todos_meses(inicio, fin)
    assert len(meses) == 36
    rutas = BASE / 'raw'
    # El catálogo es completamente sintético: nombres, categorías y precios fijos.
    # No hay extracción ni modificaciones al catálogo durante la generación.
    productos = leer_csv(BASE / 'metadatos/catalogo_base.csv')
    cats = set(p['categoria'] for p in productos)
    assert cats == set(CATEGORIAS_CANONICAS)
    assert len(productos) == int(conf['volumen']['productos_totales'])
    assert all(p['origen'] == 'sintetico' for p in productos)
    assert len({p['producto_id'] for p in productos}) == len(productos)
    assert all(int(p['producto_id']) >= primer_id and Decimal(p['precio_bs']) > 0 for p in productos)
    guardar_csv(rutas / 'productos.csv', CAMPOS['productos'],
                [{k: p[k] for k in CAMPOS['productos']} for p in productos])
    # Clientes iniciales y nuevos incorporados a lo largo de la ventana.
    num = int(conf['volumen']['clientes'])
    proporciones = conf['perfiles_clientes']
    perfiles = (['fiel'] * round(num * proporciones['fiel'])
               + ['ocasional'] * round(num * proporciones['ocasional']))
    perfiles += ['unico'] * (num - len(perfiles))
    rng.shuffle(perfiles)
    zonas = conf['zonas_genericas']; captacion = conf['captacion']
    clientes = []
    perfil_por_id = {}
    for i in range(num):
        # 55 clientes iniciales; el resto llega durante los primeros 35 meses.
        mes_index = 0 if i < conf['volumen']['clientes_iniciales'] else rng.randrange(0, 35)
        y, m = meses[mes_index]
        dia = rng.randint(1, min(calendar.monthrange(y, m)[1], 27))
        registro = date(y, m, dia)
        cid = primer_id + i
        perfil_por_id[cid] = perfiles[i]
        clientes.append({'cliente_id': str(cid), 'fecha_registro': registro.isoformat(),
                         'zona': elegir_ponderado(rng, list(zonas), list(zonas.values())),
                         'canal_captacion': elegir_ponderado(rng, list(captacion), list(captacion.values())),
                         'rango_edad': rng.choice(conf['precios']['edades_opciones'])})
    clientes.sort(key=lambda x: int(x['cliente_id']))
    guardar_csv(rutas / 'clientes.csv', CAMPOS['clientes'], clientes)
    alta = {int(c['cliente_id']): date.fromisoformat(c['fecha_registro']) for c in clientes}
    frecuencia = conf['frecuencia_simulada']
    descuentos = [int(x) for x in (BASE / 'metadatos/descuentos_base.txt').read_text().split(',') if x.strip()]
    if not descuentos:
        descuentos = conf['precios']['descuentos_fallback']
    multiplicadores = {int(m): float(v) for m, v in conf['estacionalidad'].items()}
    media_m = sum(multiplicadores.values()) / 12
    ventas = []
    pedido_id = primer_id
    venta_id = primer_id
    compras = Counter()
    ultima_compra = {}
    usados_unicos = set()
    for mes_idx, (y, m) in enumerate(meses):
        factor = multiplicadores[m] / media_m
        crecimiento = (1 + float(conf['volumen']['tendencia_demanda_mensual'])) ** mes_idx
        fluctuacion = rng.uniform(conf['volumen']['ruido_mensual_minimo'], conf['volumen']['ruido_mensual_maximo'])
        cantidad_pedidos = round(float(conf['volumen']['pedidos_base_mensual']) * factor * crecimiento * fluctuacion)
        mes_ini = max(date(y, m, 1), inicio)
        mes_fin = min(date(y, m, calendar.monthrange(y, m)[1]), fin)
        for _ in range(cantidad_pedidos):
            fecha = mes_ini + timedelta(days=rng.randrange((mes_fin - mes_ini).days + 1))
            disponibles = [cid for cid, alta_fecha in alta.items() if alta_fecha <= fecha
                            and (perfil_por_id[cid] != 'unico' or cid not in usados_unicos)]
            if not disponibles:
                raise RuntimeError('No hay clientes disponibles')
            pesos = []
            for cid in disponibles:
                perfil = perfil_por_id[cid]
                meses_desde_compra = (fecha - ultima_compra[cid]).days / 30 if cid in ultima_compra else 50
                if perfil == 'fiel':
                    peso = frecuencia['fiel_peso_si_mas_un_mes'] if meses_desde_compra > 1.0 else frecuencia['fiel_peso_habitual']
                elif perfil == 'ocasional':
                    peso = frecuencia['ocasional_peso_si_mas_tres_meses'] if meses_desde_compra > 3 else frecuencia['ocasional_peso_habitual']
                else:
                    peso = frecuencia['unico_peso']
                pesos.append(peso)
            cid = elegir_ponderado(rng, disponibles, pesos)
            compras[cid] += 1
            ultima_compra[cid] = fecha
            if perfil_por_id[cid] == 'unico':
                usados_unicos.add(cid)
            probabilidades = (conf['canales_venta_despues_web'] if fecha >= inicio_web
                              else conf['canales_venta_antes_web'])
            # Canal web aumenta gradualmente desde su lanzamiento.
            if fecha >= inicio_web:
                p = dict(probabilidades)
                progreso = max(0, (fecha - inicio_web).days / frecuencia['web_transicion_dias'])
                p['web'] = p['web'] * (frecuencia['web_inicio_fraccion_peso'] +
                                         (1 - frecuencia['web_inicio_fraccion_peso']) * min(progreso, 1))
                p['whatsapp'] += probabilidades['web'] - p['web']
                probabilidades = p
            canal = elegir_ponderado(rng, list(probabilidades), list(probabilidades.values()))
            campana = m in (2, 3, 5, 11, 12)
            prob_desc = conf['precios']['descuento_probabilidad_campana'] if campana else conf['precios']['descuento_probabilidad_normal']
            descuento = rng.choice(descuentos) if rng.random() < prob_desc else 0
            # Distribución: promedio ~1.8 líneas/pedido, sin repetir un mismo producto.
            p2 = float(conf['precios']['probabilidad_segunda_linea'])
            p3 = float(conf['precios']['probabilidad_tercera_linea'])
            p4 = float(conf['precios']['probabilidad_cuarta_linea'])
            num_lineas = 1 + (rng.random() < p2) + (rng.random() < p3) + (rng.random() < p4)
            disponibles_producto = list(productos)
            productos_pedido = []
            for _linea in range(num_lineas):
                # Las categorías reciben efectos semánticos documentados por mes.
                efectos = conf['efectos_categoria']
                pesos_categoria = [float(efectos[prod['categoria']].get(str(m), 1.0))
                                   for prod in disponibles_producto]
                elegido = elegir_ponderado(rng, disponibles_producto, pesos_categoria)
                disponibles_producto.remove(elegido)
                productos_pedido.append(elegido)
            for prod in productos_pedido:
                cantidad = elegir_ponderado(rng, conf['precios']['cantidad_opciones'], conf['precios']['cantidad_pesos'])
                # El precio del catálogo es precio vigente de octubre de 2026.
                precio = dinero(Decimal(prod['precio_bs']) * Decimal(str(1 + conf['volumen']['incremento_precio_mensual'])) ** (mes_idx - 35))
                fila = {'venta_id': str(venta_id), 'pedido_id': str(pedido_id), 'fecha': fecha.isoformat(),
                        'cliente_id': str(cid), 'producto_id': prod['producto_id'], 'cantidad': str(cantidad),
                        'precio_unitario_bs': precio, 'descuento_pct': str(descuento),
                        'total_linea_bs': '', 'canal_venta': canal, 'temporada': temporada(m)}
                fila['total_linea_bs'] = total_linea(fila)
                ventas.append(fila)
                venta_id += 1
            pedido_id += 1
    guardar_csv(rutas / 'ventas.csv', CAMPOS['ventas'], ventas)
    # Defectos con trazabilidad completa, inyectados exclusivamente en raw/.
    defectos = []
    secuencia = 0

    def agregar(tipo, archivo, registro_id, campo, anterior, nuevo):
        nonlocal secuencia
        secuencia += 1
        defectos.append({'defecto_id': f'D{secuencia:05}', 'tipo': tipo, 'archivo': archivo,
                         'registro_id': str(registro_id), 'campo': campo,
                         'valor_original': str(anterior), 'valor_alterado': str(nuevo)})

    zona_indices = rng.sample(range(num), round(num * conf['suciedad_raw']['zonas_vacias_tasa']))
    for i in zona_indices:
        fila = clientes[i]; anterior = fila['zona']; fila['zona'] = ''
        agregar('zona_vacia', 'clientes.csv', fila['cliente_id'], 'zona', anterior, '')
    guardar_csv(rutas / 'clientes.csv', CAMPOS['clientes'], clientes)
    for i in rng.sample(range(len(productos)), int(conf['suciedad_raw']['categorias_variante_cantidad'])):
        fila = productos[i]
        anterior = fila['categoria']; nuevo = anterior.upper() + ' ' if i % 2 else ' ' + anterior.lower()
        fila['categoria'] = nuevo
        agregar('categoria_variante', 'productos.csv', fila['producto_id'], 'categoria', anterior, nuevo)
    guardar_csv(rutas / 'productos.csv', CAMPOS['productos'], [{k: p[k] for k in CAMPOS['productos']} for p in productos])
    n = len(ventas)
    # Se eligen filas distintas por defecto para que cada corrección sea inequívoca.
    total_cambios = (round(n * conf['suciedad_raw']['fechas_ddmmyyyy_tasa'])
                     + conf['suciedad_raw']['cantidad_atipica_cantidad']
                     + conf['suciedad_raw']['precio_atipico_cantidad']
                     + round(n * conf['suciedad_raw']['total_incorrecto_tasa']))
    indices_elegidos = rng.sample(range(n), total_cambios)
    indices = iter(indices_elegidos)
    for _ in range(round(n * conf['suciedad_raw']['fechas_ddmmyyyy_tasa'])):
        fila = ventas[next(indices)]; anterior = fila['fecha']; d = date.fromisoformat(anterior)
        fila['fecha'] = d.strftime('%d/%m/%Y')
        agregar('fecha_formato', 'ventas.csv', fila['venta_id'], 'fecha', anterior, fila['fecha'])
    for _ in range(conf['suciedad_raw']['cantidad_atipica_cantidad']):
        fila = ventas[next(indices)]; anterior = fila['cantidad']; fila['cantidad'] = '50'
        agregar('cantidad_atipica', 'ventas.csv', fila['venta_id'], 'cantidad', anterior, '50')
    for _ in range(conf['suciedad_raw']['precio_atipico_cantidad']):
        fila = ventas[next(indices)]; anterior = fila['precio_unitario_bs']
        fila['precio_unitario_bs'] = dinero(Decimal(anterior) * 10)
        agregar('precio_atipico', 'ventas.csv', fila['venta_id'], 'precio_unitario_bs', anterior, fila['precio_unitario_bs'])
    for _ in range(round(n * conf['suciedad_raw']['total_incorrecto_tasa'])):
        fila = ventas[next(indices)]; anterior = fila['total_linea_bs']
        fila['total_linea_bs'] = dinero(Decimal(anterior) + Decimal(str(conf['suciedad_raw']['importe_error_total_bs'])))
        agregar('total_incorrecto', 'ventas.csv', fila['venta_id'], 'total_linea_bs', anterior, fila['total_linea_bs'])
    duplicados = rng.sample(sorted(set(range(n)) - set(indices_elegidos)), round(n * conf['suciedad_raw']['duplicados_ventas_tasa']))
    for ix in duplicados:
        fila = ventas[ix]
        agregar('duplicado_exacto', 'ventas.csv', fila['venta_id'], 'fila', 'una_ocurrencia', 'dos_ocurrencias')
        ventas.append(dict(fila))
    guardar_csv(rutas / 'ventas.csv', CAMPOS['ventas'], ventas)
    manifiesto = {'origen': '100% sintetico', 'semilla': seed, 'cantidad_defectos': len(defectos),
                  'defectos': defectos}
    (rutas / '_manifiesto_defectos.json').write_text(json.dumps(manifiesto, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    resumen = {'semilla': seed, 'clientes': num, 'productos': len(productos),
               'pedidos': pedido_id - primer_id, 'lineas_limpias': venta_id - primer_id,
               'lineas_raw': len(ventas), 'defectos': len(defectos),
               'perfiles_asignados': dict(Counter(perfiles)), 'inicio': inicio.isoformat(), 'fin': fin.isoformat()}
    (BASE / 'metadatos/resumen_generacion.json').write_text(json.dumps(resumen, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(json.dumps(resumen, ensure_ascii=False))
    return resumen


if __name__ == '__main__':
    cli = argparse.ArgumentParser()
    cli.add_argument('--seed', type=int, default=42)
    args = cli.parse_args()
    generar(seed=args.seed)
