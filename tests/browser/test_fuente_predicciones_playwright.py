"""Regresión de procedencia: hoy el historial se obtiene por /historial."""
from test_historial_predicciones_playwright import render,hist,pred

def test_no_se_oculta_historial_real_insuficiente():
    r=render(hist('real',10),pred('real',True))
    assert r['main_lines']==1 and r['demo_hidden']
    assert 'Ventas reales' in r['source']

def test_demo_separada_de_las_ventas_reales():
    r=render(hist('real',10),pred('sintetica'))
    assert r['main_lines']==1 and r['demo_lines']==1

def test_historico_real_con_pronostico_validado():
    r=render(hist('real',25),pred('real'))
    assert r['main_lines']==2 and r['notice_hidden']
