"""API interna para pronósticos del panel administrativo."""
import os
from fastapi import FastAPI, Header, HTTPException, Query
from pydantic import BaseModel, Field
from typing import Literal
from . import model, productos_temporada

app=FastAPI(title='Predicción TupperWare',docs_url=None,redoc_url=None)

class Request(BaseModel):
    horizonte_meses: int = Field(default=6,ge=1,le=12)
    agrupar_por: Literal['total','categoria']='total'

@app.get('/health')
def health():
    try: version=model.load().get('version_modelo','sin-entrenar')
    except Exception: version='sin-entrenar'
    return {'status':'ok','version_modelo':version}

@app.post('/predict')
def predict(request:Request):
    try: return model.predict(request.horizonte_meses,request.agrupar_por)
    except Exception: raise HTTPException(503,'No se pudo generar el pronóstico')

@app.post('/train')
def train(x_internal_token:str|None=Header(default=None)):
    token=os.getenv('ML_INTERNAL_TOKEN','')
    if not token or not x_internal_token or x_internal_token!=token:
        raise HTTPException(403,'No autorizado')
    try:
        meta=model.train()
        if meta.get('modo')=='historial_insuficiente':
            return {'version_modelo':'sin-entrenar','datos_hasta':None,'metricas':{},
                    'fuente':'real','meses_historial':meta['meses_historial'],'modo':'historial_insuficiente'}
        return {'version_modelo':meta['version_modelo'],'datos_hasta':meta['datos_hasta'],
                'entrenado_en':meta['entrenado_en'],'metricas':meta['grupos']['total']['total']['metricas']}
    except Exception: raise HTTPException(503,'Entrenamiento no disponible')

@app.get('/history')
def history(agrupar_por:Literal['total','categoria']=Query(default='total')):
    try: return model.history(agrupar_por)
    except Exception: raise HTTPException(503,'Historial temporalmente no disponible')

@app.get('/products')
def products(temporada:Literal['verano','invierno','navidad','regreso_a_clases','dia_de_la_madre','todo_el_anio']=Query(default='verano')):
    try: return productos_temporada.obtener(temporada)
    except Exception: raise HTTPException(503,'Historial de productos no disponible')

@app.get('/monitor')
def monitor():
    try:return model.monitor()
    except Exception:raise HTTPException(503,'Monitoreo no disponible')
