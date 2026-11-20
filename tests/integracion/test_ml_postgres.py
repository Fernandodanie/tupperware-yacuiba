"""Integración DESTRUCTIVA solo en BD desechable *_ml_test, con PostgreSQL y psql.

Se habilita únicamente con TUPPERWARE_TEST_PG_DSN. Nunca usar producción.
El script SQL verdadero crea ml_lectura; las credenciales viajan por el entorno
hacia psql, no en el vector de argumentos del proceso.
"""
import os
from pathlib import Path
import secrets
import shutil
import subprocess
from datetime import date
import pytest

DSN=os.getenv('TUPPERWARE_TEST_PG_DSN')
if not DSN:
    pytest.skip('Sin TUPPERWARE_TEST_PG_DSN: PostgreSQL de integración no configurado',allow_module_level=True)
psycopg=pytest.importorskip('psycopg')
from psycopg.conninfo import conninfo_to_dict, make_conninfo
from app import db_adapter, model

ROOT=Path(__file__).resolve().parents[2]
PARAMS=conninfo_to_dict(DSN)
DB=PARAMS.get('dbname','')
if not DB.endswith('_ml_test'):
    pytest.fail('TUPPERWARE_TEST_PG_DSN debe referirse a una BD DESECHABLE terminada en _ml_test')
# Los roles PostgreSQL son globales al CLUSTER. No modificar ml_lectura real.
if os.getenv('TUPPERWARE_TEST_PG_ISOLATED_CLUSTER') != 'CONFIRMO_AISLADO':
    pytest.fail('Se requiere TUPPERWARE_TEST_PG_ISOLATED_CLUSTER=CONFIRMO_AISLADO en un CLUSTER DESECHABLE separado')
if not shutil.which('psql'):
    pytest.skip('psql no disponible para ejecutar el SQL verdadero del rol',allow_module_level=True)

CREATE=[
    'CREATE TABLE IF NOT EXISTS public."Usuario" (id integer PRIMARY KEY, nombre text)',
    'CREATE TABLE IF NOT EXISTS public."Direccion" (id integer PRIMARY KEY)',
    'CREATE TABLE IF NOT EXISTS public."LogAuditoria" (id integer PRIMARY KEY)',
    'CREATE TABLE IF NOT EXISTS public."Categoria" (id integer PRIMARY KEY, nombre text)',
    'CREATE TABLE IF NOT EXISTS public."Producto" (id integer PRIMARY KEY, "categoriaId" integer)',
    '''CREATE TABLE IF NOT EXISTS public."Pedido" (
        id integer PRIMARY KEY, "creadoEn" timestamp without time zone,
        estado text, "descuentoAplicado" double precision,
        telefono text, "nombreCliente" text, direccion text)''',
    '''CREATE TABLE IF NOT EXISTS public."ItemPedido" (
        id integer PRIMARY KEY, "pedidoId" integer, "productoId" integer,
        subtotal double precision, cantidad integer)''',
]

@pytest.fixture(scope='module')
def db():
    with psycopg.connect(DSN,autocommit=True) as conn:
        # Solo tablas de prueba de esta base, nunca public de una base de producción.
        for stmt in CREATE: conn.execute(stmt)
        conn.execute('TRUNCATE public."ItemPedido", public."Pedido", public."Producto", public."Categoria", public."Usuario", public."Direccion", public."LogAuditoria"')
        conn.execute('INSERT INTO public."Categoria" (id,nombre) VALUES (1,\'cocina\'),(2,\'botellas\')')
        conn.execute('INSERT INTO public."Producto" (id,"categoriaId") VALUES (1,1),(2,2)')
        password=secrets.token_urlsafe(25)
        env={**os.environ,'ML_READONLY_PASSWORD':password}
        result=subprocess.run(['psql',DSN,'-X','-q','-v','ON_ERROR_STOP=1','-v',f'db_name={DB}'],
                              input=(ROOT/'scripts/crear-rol-lectura-ml.sql').read_text(),
                              text=True,env=env,capture_output=True)
        assert result.returncode==0,'Fallo del SQL de permisos (salida no impresa por seguridad)'
        role_dsn=make_conninfo(DSN,user='ml_lectura',password=password)
        yield conn,role_dsn
        conn.execute('TRUNCATE public."ItemPedido", public."Pedido", public."Producto", public."Categoria", public."Usuario", public."Direccion", public."LogAuditoria"')


def test_privilegios_no_acceden_pii(db):
    conn,role_dsn=db
    with psycopg.connect(role_dsn,autocommit=True) as ro:
        assert ro.execute('SELECT id FROM public."Pedido"').fetchall()==[]
        for sql in ('SELECT id FROM public."Usuario"',
                    'SELECT telefono FROM public."Pedido"',
                    'SELECT id FROM public."Direccion"',
                    'SELECT id FROM public."LogAuditoria"'):
            with pytest.raises(psycopg.errors.InsufficientPrivilege): ro.execute(sql)
    with conn.cursor() as cur:
        cur.execute('SELECT has_column_privilege(\'ml_lectura\',\'public."Pedido"\',\'telefono\',\'SELECT\')')
        assert cur.fetchone()[0] is False


def test_escenarios_y_consulta_sql_independiente(db,monkeypatch):
    conn,role_dsn=db
    end=db_adapter.last_closed_month(closing_days=15)
    # Construye desde el fin hacia atrás, con primer mes excluido.
    for length in (0,10,25):
        conn.execute('TRUNCATE public."ItemPedido",public."Pedido"')
        if length:
            dates=[];month=end
            for _ in range(length+1): dates.append(month);month=db_adapter.previous_month(month)
            dates.reverse()
            for i,period in enumerate(dates,1):
                if i>1 and i%4==0: continue  # mes vacío entre meses cerrados
                # Timestamp UTC sin zona. El instante local del último día 21:30
                # se almacena al día siguiente UTC 01:30.
                ts=f'{period}-10 12:00:00'
                if i==len(dates): ts=str(date.fromisoformat(period+'-01').replace(day=28))+' 16:00:00'
                conn.execute('INSERT INTO public."Pedido" (id,"creadoEn",estado,"descuentoAplicado",telefono,"nombreCliente",direccion) VALUES (%s,%s,%s,%s,%s,%s,%s)',
                             (i,ts,'ENTREGADO',20,'NO_REAL','NO_REAL','NO_REAL'))
                conn.execute('INSERT INTO public."ItemPedido" (id,"pedidoId","productoId",subtotal,cantidad) VALUES (%s,%s,%s,%s,1)',(i*10,i,1,80))
                conn.execute('INSERT INTO public."ItemPedido" (id,"pedidoId","productoId",subtotal,cantidad) VALUES (%s,%s,%s,%s,1)',(i*10+1,i,2,20))
                if i==2:  # Un cancelado no agrega ventas.
                    conn.execute('INSERT INTO public."Pedido" (id,"creadoEn",estado,"descuentoAplicado",telefono,"nombreCliente",direccion) VALUES (%s,%s,\'CANCELADO\',0,\'NO_REAL\',\'NO_REAL\',\'NO_REAL\')',(10000+i,ts))
                    conn.execute('INSERT INTO public."ItemPedido" (id,"pedidoId","productoId",subtotal,cantidad) VALUES (%s,%s,1,999,1)',(10000+i,10000+i))
        monkeypatch.setenv('ML_DATABASE_URL',role_dsn)
        monkeypatch.setenv('ML_DIAS_CIERRE','15')
        snap=db_adapter.load_from_postgres()
        assert snap['meses_historial']==length
        monkeypatch.setenv('DATA_SOURCE','db')
        monkeypatch.setattr(model,'db_status',lambda snap=snap:snap)
        hist=model.history()
        assert hist['meses_historial']==length
        assert hist['meses_restantes']==max(0,24-length)
        # SQL de control independiente: sumatoria prorrateada por pedidos
        # sin reutilizar SQL_VENTAS ni aggregate_rows.
        sql='''WITH o AS (
            SELECT p.id, to_char((p."creadoEn" AT TIME ZONE 'UTC') AT TIME ZONE 'America/La_Paz','YYYY-MM') AS mes,
                   p."descuentoAplicado" AS descuento,i.subtotal AS bruto,
                   SUM(i.subtotal) OVER(PARTITION BY p.id) AS suma
            FROM public."Pedido" p JOIN public."ItemPedido" i ON i."pedidoId"=p.id
            WHERE p.estado='ENTREGADO'
        ) SELECT mes,round(sum(GREATEST(0,bruto - LEAST(descuento,suma)*bruto/NULLIF(suma,0)))::numeric,2)
          FROM o GROUP BY mes ORDER BY mes'''
        results=dict(conn.execute(sql).fetchall())
        for period,value in snap['total']['total'].items():
            assert float(value)==float(results.get(period,0))
