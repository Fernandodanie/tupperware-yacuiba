"""Lectura histórica de UNIDADES por producto, independiente de ingresos monetarios.

No atribuye ventas inventadas al negocio. Los 36 meses CSV son solo demostración;
si la fuente es PostgreSQL se usan exclusivamente pedidos ENTREGADO.
"""
import csv
import os
from collections import defaultdict
from datetime import datetime
from pathlib import Path
from zoneinfo import ZoneInfo

TEMPORADAS = {
    'verano': (12, 1, 2),
    'invierno': (6, 7, 8),
    'navidad': (11, 12),
    'regreso_a_clases': (2, 3),
    'dia_de_la_madre': (5,),
    'todo_el_anio': tuple(range(1, 13)),
}

SQL_PRODUCTOS = '''
SELECT i."productoId" AS producto_id, pr."nombre" AS producto,
       c."nombre" AS categoria, i."cantidad" AS cantidad,
       to_char((p."creadoEn" AT TIME ZONE 'UTC') AT TIME ZONE 'America/La_Paz',
               'YYYY-MM-DD') AS fecha
FROM "Pedido" p
JOIN "ItemPedido" i ON i."pedidoId" = p."id"
JOIN "Producto" pr ON pr."id" = i."productoId"
JOIN "Categoria" c ON c."id" = pr."categoriaId"
WHERE p."estado" = 'ENTREGADO'
ORDER BY p."creadoEn", i."id"
'''

def calcular_unidades_por_temporada(filas, temporada, *, fuente='sintetica', hoy=None):
    if temporada not in TEMPORADAS:
        raise ValueError('Temporada inválida')
    ahora = hoy or datetime.now(ZoneInfo('America/La_Paz'))
    if isinstance(ahora, datetime) and ahora.tzinfo:
        ahora=ahora.astimezone(ZoneInfo('America/La_Paz'))
    # Excluir mes abierto; la predicción nunca observa el futuro.
    limite=f'{ahora.year:04d}-{ahora.month:02d}'
    por_producto=defaultdict(lambda: {'mensual':defaultdict(int),'nombre':'','categoria':''})
    meses=set()
    for fila in filas:
        mes=str(fila['fecha'])[:7]
        if mes >= limite: continue
        n=int(fila['cantidad'])
        if n <= 0: continue
        pid=int(fila['producto_id'])
        meses.add(mes)
        registro=por_producto[pid]
        registro['nombre']=str(fila['producto'])
        registro['categoria']=str(fila['categoria'])
        registro['mensual'][mes]+=n
    if not meses:
        return {'fuente':fuente,'temporada':temporada,'modo':'historial_insuficiente',
                'meses_historial':0,'productos':[],'nota':'No existen pedidos entregados cerrados.'}
    primero=min(meses); ultimo=max(meses)
    anio,mes=map(int,primero.split('-')); fin_anio,fin_mes=map(int,ultimo.split('-'))
    meses_continuos=[]
    while (anio,mes)<=(fin_anio,fin_mes):
        meses_continuos.append(f'{anio:04d}-{mes:02d}')
        mes+=1
        if mes==13:anio+=1;mes=1
    meses_elegidos=[x for x in meses_continuos if int(x[5:]) in TEMPORADAS[temporada]]
    if not meses_elegidos: return {'fuente':fuente,'temporada':temporada,'modo':'historial_insuficiente',
            'meses_historial':len(meses_continuos),'productos':[], 'nota':'No hay meses de esta temporada en el historial.'}
    productos=[]
    for pid,p in por_producto.items():
        unidades=sum(p['mensual'].get(m,0) for m in meses_elegidos)
        promedio_t=unidades/len(meses_elegidos)
        promedio_general=sum(p['mensual'].values())/len(meses_continuos)
        indice=round(promedio_t/promedio_general,2) if promedio_general else 0
        # Solo sugerir reposición si hay al menos 24 meses de historial.
        sugerencia=max(0, round(promedio_t)) if len(meses_continuos)>=24 else None
        productos.append({'producto_id':pid,'nombre':p['nombre'],'categoria':p['categoria'],
            'unidades_observadas':unidades,'promedio_mes_temporada':round(promedio_t,2),
            'indice_estacional':indice,'unidades_sugeridas_mes':sugerencia})
    productos.sort(key=lambda x:(-x['unidades_observadas'],-x['indice_estacional'],x['nombre']))
    suficientes=len(meses_continuos)>=24
    return {'fuente':fuente,'temporada':temporada,
       'modo':'orientativo' if suficientes else 'historial_insuficiente',
       'meses_historial':len(meses_continuos),'minimo_para_reponer':24,
       'productos':productos[:15],
       'nota':('Tendencias calculadas de registros sintéticos, no ventas reales.' if fuente=='sintetica'
               else 'Unidades entregadas observadas; estimaciones orientativas, no garantizadas.')}


def leer_csv():
    root=Path(os.getenv('DATA_DIR','/app/data'))
    with (root/'productos.csv').open(encoding='utf-8',newline='') as f:
        catalogo={int(r['producto_id']):r for r in csv.DictReader(f)}
    with (root/'ventas.csv').open(encoding='utf-8',newline='') as f:
        for r in csv.DictReader(f):
            p=catalogo.get(int(r['producto_id']))
            if p:
                yield {'producto_id':int(r['producto_id']),'producto':p['nombre'],'categoria':p['categoria'],
                       'cantidad':int(r['cantidad']),'fecha':r['fecha']}


def leer_db():
    import psycopg
    url=os.getenv('ML_DATABASE_URL','')
    if not url:raise ValueError('ML_DATABASE_URL no configurada')
    with psycopg.connect(url,connect_timeout=5,options='-c statement_timeout=8000') as conn:
        with conn.cursor() as cur:
            cur.execute(SQL_PRODUCTOS)
            cols=[c.name for c in cur.description]
            return [dict(zip(cols,row)) for row in cur.fetchall()]


def obtener(temporada):
    origen=os.getenv('DATA_SOURCE','csv').lower()
    if origen not in ('csv','db'):raise ValueError('DATA_SOURCE debe ser csv o db')
    filas=leer_db() if origen=='db' else list(leer_csv())
    return calcular_unidades_por_temporada(filas,temporada,fuente='real' if origen=='db' else 'sintetica')
