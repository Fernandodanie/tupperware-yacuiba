"""Pruebas sin PostgreSQL de la política de ventas reales."""
from datetime import date
import os
from pathlib import Path
import pytest
from app import db_adapter, model

TODAY=date(2026,11,15)

def row(id,fecha,estado='ENTREGADO',valor=100,descuento=0,categoria='conservacion',item=None):
    return {'pedido_id':id,'fecha':fecha,'estado':estado,'item_id':item or id,
            'item_subtotal':valor,'descuento_aplicado':descuento,
            'cantidad':1,'categoria':categoria}

def test_descuento_prorrateado_mes_categoria_y_cancelados():
    rows=[row(1,'2026-01-10',valor=5),
          row(2,'2026-02-12',valor=80,descuento=30,item=20),
          row(2,'2026-02-12',valor=20,descuento=30,categoria='botellas',item=21),
          row(3,'2026-02-13','CANCELADO',900),
          row(4,'2026-02-14','NUEVO',900),
          row(5,'2026-04-01',valor=50,categoria='botellas')]
    output=db_adapter.aggregate_rows(rows,today=TODAY)
    assert output['meses_historial']==9  # Febrero a octubre de 2026
    assert output['total']['total']['2026-02']==70
    assert output['categoria']['conservacion']['2026-02']==56
    assert output['categoria']['botellas']['2026-02']==14
    assert output['total']['total']['2026-03']==0
    assert output['total']['total']['2026-04']==50
    assert output['total']['total']['2026-10']==0

def test_base_vacia_sin_errores():
    r=db_adapter.aggregate_rows([],today=TODAY)
    assert r['meses_historial']==0 and r['datos_hasta'] is None
    assert len(r['total']['total'])==0

def test_descontar_mas_que_total_no_genera_negativo():
    rows=[row(1,'2026-01-10'),row(2,'2026-02-10',valor=20,descuento=1000)]
    assert db_adapter.aggregate_rows(rows,today=TODAY)['total']['total']['2026-02']==0

def test_solo_cuatro_tablas_autorizadas():
    sql=db_adapter.SQL_VENTAS
    for allowed in ['"Pedido"','"ItemPedido"','"Producto"','"Categoria"']:
        assert allowed in sql
    for forbidden in ['"Usuario"','"Direccion"','"LogAuditoria"']:
        assert forbidden not in sql
    assert "'ENTREGADO'" in sql

def test_meses_completos_y_fecha_primera_venta():
    rs=[row(1,'2024-09-20'),row(2,'2026-10-09')]
    out=db_adapter.aggregate_rows(rs,today=TODAY)
    assert out['meses_historial']==25 # Octubre 2024 a octubre 2026
    assert out['total']['total']['2024-10']==0
    assert out['total']['total']['2026-10']==100

def test_insuficiente_no_entrena_y_sin_demo(monkeypatch,tmp_path):
    monkeypatch.setenv('DATA_SOURCE','db')
    monkeypatch.setenv('DATASET_SINTETICO','false')
    monkeypatch.setattr(model,'MODEL_DIR',tmp_path)
    monkeypatch.setattr(model,'db_status',lambda:db_adapter.aggregate_rows([],today=TODAY))
    result=model.predict(6,'total')
    assert result['modo']=='historial_insuficiente'
    assert result['fuente']=='real' and result['meses_historial']==0
    assert result['predicciones']==[]
    assert not list(tmp_path.iterdir())

def test_insuficiente_con_demo_aislada(monkeypatch):
    monkeypatch.setenv('DATA_SOURCE','db')
    monkeypatch.setenv('DATASET_SINTETICO','true')
    monkeypatch.setattr(model,'db_status',lambda:db_adapter.aggregate_rows([],today=TODAY))
    monkeypatch.setattr(model,'_predict_standard',lambda *a,**kw:{'predicciones':[{'periodo':'2026-12','grupo':'total'}]})
    result=model.predict(1,'total')
    assert result['fuente']=='sintetica' and result['modo']=='historial_insuficiente'
    assert result['meses_historial']==0 and len(result['predicciones'])==1

def test_24_meses_permitidos_sin_fuga_y_no_ets(monkeypatch,tmp_path):
    monkeypatch.setenv('DATA_SOURCE','db')
    monkeypatch.setattr(model,'MODEL_DIR',tmp_path)
    # Primer mes no completo es octubre de 2024; noviembre de 2024 a octubre de 2026: 24.
    rows=[row(1,'2024-10-20',valor=100),row(2,'2025-05-17',valor=250),row(3,'2026-10-09',valor=350)]
    snapshot=db_adapter.aggregate_rows(rows,today=TODAY)
    assert snapshot['meses_historial']==24
    result=model.train(db_snapshot=snapshot)
    assert result['grupos']['total']['total']['modelo']=='seasonal_naive'
    assert result['fuente']=='real' and result['meses_historial']==24
    assert (tmp_path/'metadata-db.json').exists()
