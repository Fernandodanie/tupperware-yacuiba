"""Comparación diferida: predicciones archivadas frente a meses reales posteriores.

No calcula precisión sobre periodos que el modelo ya conocía al entrenarse.
"""
import json
from pathlib import Path
import pandas as pd


def evaluar(modelos,serie):
    valores=serie.to_dict() if hasattr(serie,'to_dict') else dict(serie)
    puntos=[];vistos=set()
    for m in modelos:
        if not m or not m.get('datos_hasta'):continue
        info=m.get('grupos',{}).get('total',{}).get('total',{})
        forecast=info.get('forecast_12',[])
        origen=str(m['datos_hasta'])
        try: meses=pd.period_range(pd.Period(origen,freq='M')+1,periods=len(forecast),freq='M')
        except Exception:continue
        for mes,previsto in zip(meses,forecast):
            key=str(mes)
            if key not in valores or (origen,key) in vistos:continue
            vistos.add((origen,key));observado=float(valores[key]);estimado=float(previsto)
            puntos.append({'modelo_hasta':origen,'periodo':key,'estimado':round(estimado,2),'observado':round(observado,2),'error_absoluto':round(abs(estimado-observado),2)})
    if not puntos:return {'modo':'sin_evaluacion','puntos':[],'metricas':{},'nota':'Aún no ha transcurrido un mes cerrado posterior al pronóstico.'}
    mae=sum(p['error_absoluto'] for p in puntos)/len(puntos)
    smape=sum(200*p['error_absoluto']/max(1e-9,abs(p['estimado'])+abs(p['observado'])) for p in puntos)/len(puntos)
    return {'modo':'evaluado','puntos':puntos,'metricas':{'mae':round(mae,2),'smape':round(smape,2)},
            'nota':'Solo compara un pronóstico guardado antes del mes observado.'}


def leer_archivo(f):
    if not Path(f).exists():return []
    result=[]
    for line in Path(f).read_text(encoding='utf-8').splitlines():
        try:result.append(json.loads(line))
        except json.JSONDecodeError:continue
    return result[-24:]
