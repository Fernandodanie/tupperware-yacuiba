"""Adaptador SQL de ventas económicas, con periodización local y cierre conservador.

Las columnas de fecha de Prisma se guardan como TIMESTAMP UTC sin tz en PostgreSQL.
La consulta convierte primero el instante UTC a horario local de Bolivia. Nunca
consulta usuarios, teléfonos, direcciones ni registros de auditoría.
"""
from collections import defaultdict
from datetime import date, datetime, timedelta
from decimal import Decimal, ROUND_HALF_UP
from zoneinfo import ZoneInfo
import calendar
import os
import pandas as pd

LA_PAZ = ZoneInfo('America/La_Paz')

# to_char estabiliza el resultado en fecha local sin depender de TimeZone de psycopg.
SQL_VENTAS = '''
SELECT p."id" AS pedido_id,
       to_char((p."creadoEn" AT TIME ZONE 'UTC') AT TIME ZONE 'America/La_Paz',
               'YYYY-MM-DD HH24:MI:SS') AS fecha,
       p."estado" AS estado, p."descuentoAplicado" AS descuento_aplicado,
       i."id" AS item_id, i."subtotal" AS item_subtotal,
       i."cantidad" AS cantidad, c."nombre" AS categoria
FROM "Pedido" AS p
JOIN "ItemPedido" AS i ON i."pedidoId" = p."id"
JOIN "Producto" AS pr ON pr."id" = i."productoId"
JOIN "Categoria" AS c ON c."id" = pr."categoriaId"
WHERE p."estado" = 'ENTREGADO'
ORDER BY p."creadoEn", p."id", i."id"
'''


def local_now(now=None):
    if now is None:
        return datetime.now(LA_PAZ)
    if isinstance(now, date) and not isinstance(now, datetime):
        return datetime(now.year, now.month, now.day, tzinfo=LA_PAZ)
    if now.tzinfo is None:
        return now.replace(tzinfo=LA_PAZ)
    return now.astimezone(LA_PAZ)


def month_key(value):
    if isinstance(value, str):
        value = datetime.fromisoformat(value.replace('Z', '+00:00'))
    # La fecha SQL to_char ya contiene hora local. Solo convertir valores aware.
    if isinstance(value, datetime) and value.tzinfo is not None:
        value = value.astimezone(LA_PAZ)
    return f'{value.year:04d}-{value.month:02d}'


def next_month(period):
    year, month = map(int, period.split('-'))
    return f'{year + (month == 12):04d}-{month % 12 + 1:02d}'


def previous_month(period):
    year, month = map(int, period.split('-'))
    return f'{year - (month == 1):04d}-{12 if month == 1 else month - 1:02d}'


def dias_cierre():
    raw=os.getenv('ML_DIAS_CIERRE', '15')
    try: n=int(raw)
    except (TypeError, ValueError): raise ValueError('ML_DIAS_CIERRE debe ser un entero de 0 a 60')
    if not 0 <= n <= 60: raise ValueError('ML_DIAS_CIERRE debe estar entre 0 y 60')
    return n


def last_closed_month(today=None, closing_days=None):
    """El mes M se consolida cuando fecha_local >= último_día(M) + N días.

    Ejemplo: octubre termina el 31; con N=15 se consolida desde 15/nov.
    """
    now=local_now(today).date()
    n=dias_cierre() if closing_days is None else closing_days
    if not isinstance(n, int) or not 0 <= n <= 60:
        raise ValueError('ML_DIAS_CIERRE debe estar entre 0 y 60')
    p=previous_month(f'{now.year:04d}-{now.month:02d}')
    for _ in range(4):
        yr,mo=map(int,p.split('-'))
        last=date(yr,mo,calendar.monthrange(yr,mo)[1])
        if now >= last+timedelta(days=n): return p
        p=previous_month(p)
    return p


def aggregate_rows(rows, today=None, closing_days=None):
    """Prorratea descuentos económicos de pedidos ENTREGADO en meses consolidados.

    No combina fuentes. La fecha SQL (texto local) evita sesgo al pasar medianoche
    UTC; los datetime aware se convierten explícitamente a America/La_Paz.
    El primer mes ENTREGADO queda fuera por posible falta de datos anteriores.
    """
    end=last_closed_month(today,closing_days)
    delivered=[r for r in rows if str(r['estado']).upper()=='ENTREGADO' and month_key(r['fecha'])<=end]
    first=min((month_key(r['fecha']) for r in delivered),default=None)
    start=next_month(first) if first else None
    periods=[];cursor=start
    while cursor and cursor<=end:
        periods.append(cursor);cursor=next_month(cursor)
    grouped=defaultdict(list)
    for r in delivered:
        if start and start<=month_key(r['fecha'])<=end:
            grouped[r['pedido_id']].append(r)
    totals=defaultdict(Decimal);categories=defaultdict(Decimal);cat_names=set()
    for items in grouped.values():
        gross=sum((max(Decimal('0'),Decimal(str(r['item_subtotal']))) for r in items),Decimal('0'))
        discount=min(max(Decimal('0'),Decimal(str(items[0]['descuento_aplicado'] or 0))),gross)
        for r in items:
            period=month_key(r['fecha']);cat=str(r['categoria']);cat_names.add(cat)
            item=max(Decimal('0'),Decimal(str(r['item_subtotal'])))
            net=item*(Decimal('1')-discount/gross) if gross else Decimal('0')
            totals[period]+=net;categories[(period,cat)]+=net
    def money(n): return float(n.quantize(Decimal('.01'),rounding=ROUND_HALF_UP))
    full=pd.Series({p:money(totals[p]) for p in periods},dtype=float)
    by_cat={cat:pd.Series({p:money(categories[(p,cat)]) for p in periods},dtype=float)
            for cat in sorted(cat_names)}
    return {'total':{'total':full},'categoria':by_cat,
            'meses_historial':len(periods),'datos_hasta':end if periods else None}


def load_from_postgres():
    """Conexión de solo lectura a través del rol ml_lectura sin exponer PII."""
    url=os.getenv('ML_DATABASE_URL','')
    if not url: raise ValueError('ML_DATABASE_URL no configurada para lectura restringida')
    import psycopg
    with psycopg.connect(url, connect_timeout=5, options='-c statement_timeout=8000') as conn:
        with conn.cursor() as cur:
            cur.execute(SQL_VENTAS)
            columns=[c.name for c in cur.description]
            rows=[dict(zip(columns,r)) for r in cur.fetchall()]
    return aggregate_rows(rows)
