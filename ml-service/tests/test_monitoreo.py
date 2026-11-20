from app.monitoring import evaluar

def test_compara_solo_futuro():
    m={'datos_hasta':'2025-10','grupos':{'total':{'total':{'forecast_12':[100,130]}}}}
    data={'2025-10':800,'2025-11':105,'2025-12':110}
    r=evaluar([m],data)
    assert r['modo']=='evaluado'
    assert len(r['puntos'])==2
    assert r['puntos'][0]['periodo']=='2025-11'
    assert r['metricas']['mae']==12.5

def test_sin_mes_nuevo_no_inventa_precision():
    m={'datos_hasta':'2025-10','grupos':{'total':{'total':{'forecast_12':[100]}}}}
    assert evaluar([m],{'2025-10':100})['modo']=='sin_evaluacion'
