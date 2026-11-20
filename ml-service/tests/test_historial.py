"""Casos puros: corte por día local y no mezcla de fuentes en /history."""
from datetime import date, datetime, timezone
from zoneinfo import ZoneInfo
from fastapi.testclient import TestClient
import pytest
from app import db_adapter, model
from app.main import app

TODAY=date(2026,11,15)
client=TestClient(app)

def line(order,when,status='ENTREGADO',amount=100,discount=0,cat='cocina',item=1):
    return {'pedido_id':order,'fecha':when,'estado':status,'item_id':item,
            'item_subtotal':amount,'descuento_aplicado':discount,
            'cantidad':1,'categoria':cat}

def test_cruce_utc_frontera_mes_bolivia():
    # 1 de noviembre 01:30 UTC es 31 octubre 21:30 en Bolivia.
    assert db_adapter.month_key(datetime(2026,11,1,1,30,tzinfo=timezone.utc))=='2026-10'
    assert db_adapter.month_key('2026-10-31 21:30:00')=='2026-10'
    assert db_adapter.month_key('2026-11-01T01:30:00Z')=='2026-10'
    assert db_adapter.local_now(datetime(2026,11,1,1,30,tzinfo=timezone.utc)).hour==21
    sql=db_adapter.SQL_VENTAS
    assert "AT TIME ZONE 'UTC'" in sql and "AT TIME ZONE 'America/La_Paz'" in sql

def test_cierre_justo_antes_despues(monkeypatch):
    assert db_adapter.last_closed_month(date(2026,11,14),15)=='2026-09'
    assert db_adapter.last_closed_month(date(2026,11,15),15)=='2026-10'
    assert db_adapter.last_closed_month(date(2026,11,1),0)=='2026-10'
    monkeypatch.setenv('ML_DIAS_CIERRE','15')
    assert db_adapter.last_closed_month(date(2026,11,14))=='2026-09'
    monkeypatch.setenv('ML_DIAS_CIERRE','abc')
    with pytest.raises(ValueError):db_adapter.last_closed_month(date(2026,11,15))

def test_entregado_a_2130_ultimo_dia_y_pendientes_antiguos():
    rows=[line(1,'2026-08-11'),line(2,'2026-09-12',amount=120,discount=20),
          line(3,'2026-10-31 21:30:00',amount=99),
          line(4,'2026-06-01',status='NUEVO',amount=9000),
          line(5,'2026-09-09',status='EN_PROCESO',amount=9000),
          line(6,'2026-10-02',status='CANCELADO',amount=9000)]
    before=db_adapter.aggregate_rows(rows,today=date(2026,11,14),closing_days=15)
    assert before['datos_hasta']=='2026-09'
    assert before['total']['total']['2026-09']==100
    after=db_adapter.aggregate_rows(rows,today=TODAY,closing_days=15)
    assert after['datos_hasta']=='2026-10'
    assert after['total']['total']['2026-10']==99
    assert after['total']['total']['2026-09']==100

def test_historial_cero_diez_veinticinco_meses(monkeypatch):
    monkeypatch.setenv('DATA_SOURCE','db')
    monkeypatch.setenv('ML_ESTIMACION_PRELIMINAR','false')
    for count in (0,10,25):
        # Mes inicial fuera de serie; count meses posteriores, hasta octubre 2026.
        end='2026-10'
        dates=[];cur=end
        for _ in range(count+1):
            dates.append(cur);cur=db_adapter.previous_month(cur)
        dates.reverse()
        rows=[line(i+1,d+'-05',cat='cocina') for i,d in enumerate(dates)] if count else []
        snapshot=db_adapter.aggregate_rows(rows,today=TODAY,closing_days=15)
        monkeypatch.setattr(model,'db_status',lambda snapshot=snapshot:snapshot)
        result=model.history('total')
        assert result['meses_historial']==count
        assert len(result['serie'])==count
        assert result['fuente']=='real' and result['meses_restantes']==max(0,24-count)
        assert result['modo']==('historial' if count>=24 else 'historial_insuficiente')
        if count: assert result['resumen']['categorias_principales'][0]['categoria']=='cocina'

def test_preliminar_solo_12_a_23_con_opcion(monkeypatch):
    months=['2025-08']
    for _ in range(14): months.append(db_adapter.next_month(months[-1]))
    rows=[line(i,p+'-02',amount=70+i) for i,p in enumerate(months)]
    snap=db_adapter.aggregate_rows(rows,today=TODAY,closing_days=15)
    assert snap['meses_historial']==14
    monkeypatch.setenv('DATA_SOURCE','db')
    monkeypatch.setattr(model,'db_status',lambda:snap)
    monkeypatch.setenv('ML_ESTIMACION_PRELIMINAR','false')
    assert model.history('total')['estimacion_preliminar']==[]
    monkeypatch.setenv('ML_ESTIMACION_PRELIMINAR','true')
    result=model.history('total')
    assert len(result['estimacion_preliminar'])==6
    assert 'metricas' not in result
    assert result['estimacion_preliminar'][0]['grupo']=='total'

def test_endpoint_historial_csv_y_parametros(monkeypatch):
    monkeypatch.setenv('DATA_SOURCE','csv')
    from pathlib import Path
    p = Path(__file__).resolve().parents[2] / 'data' / 'processed'
    if not p.exists():
        p = Path('/app/data')
    monkeypatch.setattr(model, 'DATA_DIR', p)
    result=client.get('/history?agrupar_por=total')
    assert result.status_code==200,result.text
    body=result.json();assert body['fuente']=='sintetica' and body['meses_historial']==36
    assert len(body['serie'])==36 and body['resumen']['mejor_mes']
    assert client.get('/history?agrupar_por=desconocido').status_code==422
    assert client.get('/history?agrupar_por=categoria').status_code==200

def test_endpoint_historial_db_vacio_sin_entrenar(monkeypatch,tmp_path):
    monkeypatch.setenv('DATA_SOURCE','db')
    monkeypatch.setattr(model,'MODEL_DIR',tmp_path)
    monkeypatch.setattr(model,'db_status',lambda:db_adapter.aggregate_rows([],today=TODAY))
    r=client.get('/history')
    assert r.status_code==200
    assert r.json()['fuente']=='real' and r.json()['serie']==[]
    assert not list(tmp_path.iterdir())
