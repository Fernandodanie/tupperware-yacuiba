from datetime import datetime
from zoneinfo import ZoneInfo
from app.productos_temporada import calcular_unidades_por_temporada, TEMPORADAS, SQL_PRODUCTOS

HOY=datetime(2026,11,17,tzinfo=ZoneInfo('America/La_Paz'))

def registro(mes,pid=5,cantidad=2,nombre='Botella de prueba',cat='Botellas'):
    return dict(fecha=mes+'-16',producto_id=pid,producto=nombre,categoria=cat,cantidad=cantidad)

def test_calor_frio_y_navidad_en_hemisferio_sur():
    assert TEMPORADAS['verano']==(12,1,2)
    assert TEMPORADAS['invierno']==(6,7,8)
    assert TEMPORADAS['navidad']==(11,12)
    rows=[registro('2024-12',cantidad=8),registro('2025-06',cantidad=1),registro('2025-12',cantidad=6)]
    verano=calcular_unidades_por_temporada(rows,'verano',hoy=HOY)
    invierno=calcular_unidades_por_temporada(rows,'invierno',hoy=HOY)
    navidad=calcular_unidades_por_temporada(rows,'navidad',hoy=HOY)
    assert verano['productos'][0]['unidades_observadas']==14
    assert invierno['productos'][0]['unidades_observadas']==1
    assert navidad['productos'][0]['unidades_observadas']==14

def test_mes_abierto_no_se_cuenta():
    datos=[registro('2025-12',cantidad=8),registro('2026-11',cantidad=100)]
    v=calcular_unidades_por_temporada(datos,'navidad',hoy=HOY)
    assert v['productos'][0]['unidades_observadas']==8

def test_sin_historial_no_inventa_reposicion():
    assert calcular_unidades_por_temporada([],'verano',hoy=HOY)['productos']==[]
    v=calcular_unidades_por_temporada([registro('2026-01'),registro('2026-02')],'verano',fuente='real',hoy=HOY)
    assert v['modo']=='historial_insuficiente'
    assert v['productos'][0]['unidades_sugeridas_mes'] is None
    assert v['fuente']=='real'

def test_sugerencia_solo_con_24_meses_o_mas():
    rows=[registro(f'{year}-{month:02d}',cantidad=month) for year in (2024,2025) for month in range(1,13)]
    r=calcular_unidades_por_temporada(rows,'verano',hoy=HOY)
    assert r['meses_historial']==24 and r['modo']=='orientativo'
    assert r['productos'][0]['unidades_sugeridas_mes'] is not None

def test_mal_temporada_y_consulta_sql_sin_datos_personales():
    import pytest
    with pytest.raises(ValueError):calcular_unidades_por_temporada([],'desconocida',hoy=HOY)
    for forbidden in ['"Usuario"','"Direccion"','"LogAuditoria"','"telefono"']:
        assert forbidden not in SQL_PRODUCTOS
    assert "'ENTREGADO'" in SQL_PRODUCTOS
    assert 'America/La_Paz' in SQL_PRODUCTOS
