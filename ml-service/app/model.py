"""Comparación temporal sin fuga de información futura."""
import json
import os
from datetime import datetime, timezone
from pathlib import Path

import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
from statsmodels.tsa.holtwinters import ExponentialSmoothing
from . import db_adapter

DATA_DIR = Path(os.getenv('DATA_DIR', '/app/data'))
MODEL_DIR = Path(os.getenv('MODEL_DIR', '/app/models'))


def season(month):
    return {2:'regreso_a_clases',3:'dia_del_padre',5:'dia_de_la_madre',11:'navidad',12:'navidad'}.get(month,'normal')


def source():
    value = os.getenv('DATA_SOURCE','csv').lower()
    if value not in ('csv','db'):
        raise ValueError('DATA_SOURCE debe ser csv o db')
    return value


def db_status():
    # La consulta se ejecuta solo cuando se pide predicción o entrenamiento.
    return db_adapter.load_from_postgres()


def read_series(group='total', source_override=None, db_snapshot=None):
    actual=source_override or source()
    if actual=='db':
        snapshot=db_snapshot if db_snapshot is not None else db_status()
        return snapshot[group]
    if group == 'total':
        df = pd.read_csv(DATA_DIR / 'serie_mensual.csv')
        return {'total': df.set_index('periodo')['ventas_bs'].astype(float)}
    cats = pd.read_csv(DATA_DIR / 'serie_mensual_categoria.csv')
    return {cat: g.set_index('periodo')['ventas_bs'].astype(float) for cat,g in cats.groupby('categoria')}


def features(indices):
    indices = np.asarray(indices)
    # Dummies del MES (no variables calculadas con el futuro)
    return np.column_stack([indices / 36.0] + [(indices % 12 == m).astype(float) for m in range(12)])


def forecast_one(y, horizon, method):
    y = np.asarray(y, dtype=float)
    h = np.arange(len(y), len(y)+horizon)
    if method == 'seasonal_naive':
        return np.maximum(0, np.asarray([y[-12+i % 12] for i in range(horizon)]))
    if method == 'ridge':
        reg = Ridge(alpha=3.0).fit(features(np.arange(len(y))),y)
        return np.maximum(0,reg.predict(features(h)))
    if method in ('ets_add', 'ets_mul'):
        model = ExponentialSmoothing(y,trend='add',seasonal='add' if method=='ets_add' else 'mul',seasonal_periods=12, initialization_method='estimated')
        with np.errstate(all='ignore'):
            fitted = model.fit(optimized=True, use_brute=False)
            return np.maximum(0,np.asarray(fitted.forecast(horizon)))
    raise ValueError('Modelo desconocido')


def metrics(real, predicted):
    a=np.asarray(real,float); b=np.asarray(predicted,float)
    return {'mae':float(np.mean(np.abs(a-b))), 'rmse':float(np.sqrt(np.mean((a-b)**2))),
            'smape':float(np.mean(200*np.abs(a-b)/np.maximum(np.abs(a)+np.abs(b),1e-9)))}


def backtest(y,method,min_train=24):
    y=np.asarray(y,float)
    if len(y)<min_train+1: raise ValueError('Se requieren al menos 25 meses completos')
    actual=[]; forecasts=[]
    for end in range(min_train,len(y)):
        try: pred=forecast_one(y[:end],1,method)[0]
        except Exception:
            if method=='seasonal_naive': raise
            return None
        actual.append(y[end]);forecasts.append(float(pred))
    return metrics(actual,forecasts),np.array(actual)-np.array(forecasts)


def choose_model(y):
    base=backtest(y,'seasonal_naive')
    best_name='seasonal_naive'; best=base
    for method in ('ridge','ets_add','ets_mul'):
        candidate=backtest(y,method)
        if candidate and candidate[0]['smape'] < best[0]['smape']-0.25:
            best_name=method;best=candidate
    return best_name,best[0],base[0],best[1]


def train(source_override=None, db_snapshot=None):
    actual=source_override or source()
    snapshot=db_snapshot if db_snapshot is not None else (db_status() if actual=='db' else None)
    if actual=='db' and snapshot['meses_historial']<24:
        # No entrenar ni sobrescribir el archivo del modelo cuando faltan meses.
        return {'modo':'historial_insuficiente','fuente':'real',
                'meses_historial':snapshot['meses_historial']}
    all_groups={'total':read_series('total', actual, snapshot), 'categoria':read_series('categoria', actual, snapshot)}
    results={}; until=None
    for mode,groups in all_groups.items():
        results[mode]={}
        for name,s in groups.items():
            s=s.sort_index()
            if not len(s):continue
            if until is None: until=s.index[-1]
            if len(s)==24:
                # ETS / Ridge no se comparan aún en origen móvil con 24 meses.
                model='seasonal_naive'
                diagnostics,resids = backtest(s.to_numpy(),model,min_train=12)
                metric=baseline=diagnostics
            else:
                model,metric,baseline,resids=choose_model(s.to_numpy())
            results[mode][name]={'modelo':model,'metricas':metric,'baseline':baseline,
                                 'residual_abs_p90':float(np.quantile(np.abs(resids),.90)) if len(resids) else 0,
                                 'forecast_12':[float(x) for x in forecast_one(s.to_numpy(),12,model)]}
    MODEL_DIR.mkdir(parents=True,exist_ok=True)
    metadata={'version_modelo':datetime.now(timezone.utc).strftime('%Y%m%dT%H%M%SZ'),
              'entrenado_en':datetime.now(timezone.utc).isoformat(),'datos_hasta':until,
              'fuente':'real' if actual=='db' else 'sintetica',
              'meses_historial':snapshot['meses_historial'] if snapshot else 36,
              'grupos':results}
    target=MODEL_DIR/('metadata-db.json' if actual=='db' else 'metadata.json')
    # Archivar el modelo anterior antes de actualizarlo para medir desempeño fuera de muestra.
    if target.exists():
        try:
            previous=json.loads(target.read_text(encoding='utf-8'))
            archive=MODEL_DIR/('modelos-archivo-db.jsonl' if actual=='db' else 'modelos-archivo-csv.jsonl')
            with archive.open('a',encoding='utf-8') as h:
                h.write(json.dumps(previous,ensure_ascii=False)+'\n')
        except (ValueError,OSError):
            pass
    temp=target.with_suffix('.tmp');temp.write_text(json.dumps(metadata,ensure_ascii=False,indent=2),encoding='utf-8')
    temp.replace(target)
    return metadata


def load(source_override=None, db_snapshot=None):
    actual=source_override or source()
    f=MODEL_DIR/('metadata-db.json' if actual=='db' else 'metadata.json')
    # Un modelo entrenado con datos viejos no debe ocultar nuevos registros.
    if f.exists():
        meta=json.loads(f.read_text(encoding='utf-8'))
        if actual=='csv':return meta
        snapshot=db_snapshot if db_snapshot is not None else db_status()
        if snapshot['meses_historial']<24:
            return {'modo':'historial_insuficiente','fuente':'real','meses_historial':snapshot['meses_historial']}
        if meta.get('datos_hasta')==snapshot['datos_hasta'] and meta.get('meses_historial')==snapshot['meses_historial']:
            return meta
    return train(actual, db_snapshot)


def predict(months,mode):
    actual=source()
    snapshot=db_status() if actual=='db' else None
    if snapshot is not None and snapshot['meses_historial']<24:
        n=snapshot['meses_historial']
        if os.getenv('DATASET_SINTETICO','false').lower()=='true':
            # Demo por separado, jamás se juntan series ni pronósticos reales.
            demo=_predict_standard(months,mode,'csv')
            demo.update({'modo':'historial_insuficiente','fuente':'sintetica',
                         'meses_historial':n,'datos_sinteticos':True})
            return demo
        return {'version_modelo':'sin-entrenar','datos_hasta':snapshot['datos_hasta'],
                'metricas':{},'predicciones':[],'resumen_temporadas':[],
                'modo':'historial_insuficiente','fuente':'real',
                'meses_historial':n,'datos_sinteticos':False}
    return _predict_standard(months,mode,actual,snapshot)


def _predict_standard(months,mode,actual,db_snapshot=None):
    meta=load(actual,db_snapshot)
    groups=read_series(mode,actual,db_snapshot)
    predictions=[]; summaries={}
    for group,s in groups.items():
        name=meta['grupos'][mode].get(group)
        if not name:
            meta=train(actual,db_snapshot);name=meta['grupos'][mode][group]
        pred=np.asarray(name['forecast_12'][:months],dtype=float)
        dates=pd.period_range(pd.Period(s.index[-1],freq='M')+1,periods=months,freq='M')
        margin=name['residual_abs_p90']
        for date,value in zip(dates,pred):
            value=float(value); tag=season(date.month)
            predictions.append({'periodo':str(date),'grupo':group,'ventas_estimadas_bs':round(value,2),
                                'intervalo_bs':[round(max(0,value-margin),2),round(value+margin,2)],'temporada':tag})
            summaries.setdefault(tag,[]).append(value)
    avg=np.mean([x['ventas_estimadas_bs'] for x in predictions]) if predictions else 0
    summary=[{'temporada':key,'ventas_estimadas_bs':round(float(sum(v)),2),
              'vs_promedio_pct':round((float(np.mean(v))/avg-1)*100,2) if avg else 0}
             for key,v in summaries.items()]
    metric=meta['grupos'][mode]['total']['metricas'] if mode=='total' else {
        k:round(float(np.mean([x['metricas'][k] for x in meta['grupos'][mode].values()])),2)
        for k in ('mae','rmse','smape')}
    base=meta['grupos'][mode]['total']['baseline'] if mode=='total' else {
        k:float(np.mean([x['baseline'][k] for x in meta['grupos'][mode].values()]))
        for k in ('mae','rmse','smape')}
    return {'version_modelo':meta['version_modelo'],'datos_hasta':meta['datos_hasta'],
            'metricas':{**metric,'baseline_smape':base['smape']},
            'predicciones':predictions,'resumen_temporadas':summary,
            'entrenado_en':meta['entrenado_en'],
            'datos_sinteticos':actual=='csv','fuente':meta['fuente'],
            'meses_historial':meta['meses_historial'],'modo':'prediccion'}


def history(group='total'):
    """Historial de la fuente efectiva, sin entrenamiento ni sustitución por demo.

    Para DB nunca se devuelve historia CSV, incluso con <24 meses. Las series
    de CSV y DB se identifican y se devuelven en respuestas separadas.
    """
    if group not in ('total','categoria'):
        raise ValueError('agrupar_por debe ser total o categoria')
    actual=source()
    snapshot=db_status() if actual=='db' else None
    series=read_series(group,actual,snapshot)
    all_total=read_series('total',actual,snapshot)['total'].sort_index()
    all_categories=read_series('categoria',actual,snapshot)
    def round_bs(value): return round(float(value),2)
    rows=[{'periodo':str(period),'grupo':name,'ventas_bs':round_bs(value)}
          for name,values in sorted(series.items()) for period,value in values.sort_index().items()]
    last=all_total.index[-1] if len(all_total) else None
    best=str(all_total.idxmax()) if len(all_total) else None
    cats=sorted(({'categoria':name,'ventas_bs':round_bs(values.sum())}
                 for name,values in all_categories.items()),
                key=lambda x:(-x['ventas_bs'],x['categoria']))
    months=len(all_total)
    prelim=[]
    if (actual=='db' and 12<=months<24 and
            os.getenv('ML_ESTIMACION_PRELIMINAR','false').lower()=='true'):
        for name,values in series.items():
            values=values.sort_index()
            if len(values)<12: continue
            dates=pd.period_range(pd.Period(values.index[-1],freq='M')+1,periods=6,freq='M')
            estimates=forecast_one(values.to_numpy(),6,'seasonal_naive')
            prelim.extend({'periodo':str(d),'grupo':name,'ventas_estimadas_bs':round_bs(value)}
                          for d,value in zip(dates,estimates))
    return {'fuente':'real' if actual=='db' else 'sintetica',
            'modo':'historial_insuficiente' if actual=='db' and months<24 else 'historial',
            'datos_hasta':snapshot['datos_hasta'] if snapshot else last,
            'meses_historial':months,'meses_restantes':max(0,24-months) if actual=='db' else 0,
            'serie':rows,'estimacion_preliminar':prelim,
            'resumen':{'ultimo_mes':str(last) if last else None,
                      'ventas_ultimo_mes_bs':round_bs(all_total.iloc[-1]) if months else 0,
                      'promedio_mensual_bs':round_bs(all_total.mean()) if months else 0,
                      'mejor_mes':best,'mejor_mes_bs':round_bs(all_total.max()) if months else 0,
                      'categorias_principales':cats[:5]}}


def monitor():
    from . import monitoring
    actual=source()
    snapshot=db_status() if actual=='db' else None
    serie=read_series('total',actual,snapshot)['total']
    folder=MODEL_DIR
    archivo=folder/('modelos-archivo-db.jsonl' if actual=='db' else 'modelos-archivo-csv.jsonl')
    modelos=monitoring.leer_archivo(archivo)
    actual_modelo=folder/('metadata-db.json' if actual=='db' else 'metadata.json')
    if actual_modelo.exists():
        try:modelos.append(json.loads(actual_modelo.read_text(encoding='utf-8')))
        except ValueError:pass
    result=monitoring.evaluar(modelos,serie)
    result['fuente']='real' if actual=='db' else 'sintetica'
    return result
