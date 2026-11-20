import os
from pathlib import Path
import pytest
from fastapi.testclient import TestClient
from app import model
from app.main import app

ROOT=Path(__file__).resolve().parents[2]

@pytest.fixture(autouse=True)
def setup(tmp_path,monkeypatch):
    monkeypatch.setattr(model,'DATA_DIR',Path(os.environ['DATA_DIR']) if os.getenv('DATA_DIR') else ROOT/'data'/'processed')
    monkeypatch.setattr(model,'MODEL_DIR',tmp_path)
    monkeypatch.setenv('DATA_SOURCE','csv')
    monkeypatch.setenv('ML_INTERNAL_TOKEN','test-token')

client=TestClient(app)

def test_health():
    assert client.get('/health').status_code==200

def test_predict_contract():
    r=client.post('/predict',json={'horizonte_meses':2,'agrupar_por':'total'})
    assert r.status_code==200,r.text
    d=r.json();assert len(d['predicciones'])==2
    assert {'mae','rmse','smape','baseline_smape'}<=d['metricas'].keys()

def test_bad_request():
    assert client.post('/predict',json={'horizonte_meses':13}).status_code==422
    assert client.post('/predict',json={'agrupar_por':'usuario'}).status_code==422

def test_train_token():
    assert client.post('/train').status_code==403
    assert client.post('/train',headers={'X-Internal-Token':'wrong'}).status_code==403
    assert client.post('/train',headers={'X-Internal-Token':'test-token'}).status_code==200

def test_no_future_data():
    s=model.read_series('total')['total'].to_numpy()
    a=model.backtest(s,'seasonal_naive')
    changed=s.copy();changed[-1]*=50
    b=model.backtest(changed,'seasonal_naive')
    assert len(a[1])==12 and len(b[1])==12
    assert (a[1][:-1]==b[1][:-1]).all()

def test_model_not_worse_than_baseline():
    s=model.read_series('total')['total'].to_numpy()
    name,best,baseline,_=model.choose_model(s)
    assert best['smape']<=baseline['smape']+0.0001
