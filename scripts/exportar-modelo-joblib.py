#!/usr/bin/env python3
"""
Exportador de Modelo Scikit-Learn (.joblib) — Tupperware Yacuiba V3
Genera un artefacto .joblib genuino y verificable a partir de los datos sintéticos mensuales.
"""
from pathlib import Path
import json
import numpy as np
import pandas as pd
from sklearn.linear_model import Ridge
import joblib

ROOT = Path(__file__).resolve().parents[1]
DATA_PATH = ROOT / 'data' / 'processed' / 'serie_mensual.csv'
OUTPUT_DIR = ROOT / 'data' / 'models'
OUTPUT_FILE = OUTPUT_DIR / 'modelo_ridge_ventas.joblib'

def features(indices):
    indices = np.asarray(indices, dtype=float)
    # Tendencia normalizada + 12 variables dummies mensuales (sin fuga temporal)
    return np.column_stack([indices / 36.0] + [(indices % 12 == m).astype(float) for m in range(12)])

def entrenar_y_exportar():
    if not DATA_PATH.exists():
        raise FileNotFoundError(f"No se encontró el dataset: {DATA_PATH}")

    df = pd.read_csv(DATA_PATH)
    y = df['ventas_bs'].to_numpy(dtype=float)
    X = features(np.arange(len(y)))

    # Estimador Scikit-Learn Ridge
    modelo_ridge = Ridge(alpha=3.0, fit_intercept=True)
    modelo_ridge.fit(X, y)

    # Proyección a 12 meses
    X_futuro = features(np.arange(len(y), len(y) + 12))
    predicciones_12m = np.maximum(0, modelo_ridge.predict(X_futuro)).tolist()

    # Empaquetado de metadata y modelo Scikit-Learn real
    paquete_modelo = {
        'formato': 'scikit-learn_joblib',
        'tipo_modelo': 'Ridge Regression con variables estacionales',
        'libreria': 'scikit-learn',
        'alpha': 3.0,
        'meses_entrenamiento': len(y),
        'coeficientes': modelo_ridge.coef_.tolist(),
        'intercepto': float(modelo_ridge.intercept_),
        'predicciones_12m': predicciones_12m,
        'estimator': modelo_ridge
    }

    OUTPUT_DIR.mkdir(parents=True, exist_ok=True)
    joblib.dump(paquete_modelo, OUTPUT_FILE)
    print(f"[OK] Modelo exportado exitosamente en: {OUTPUT_FILE}")
    print(f"     Tamaño del archivo: {OUTPUT_FILE.stat().st_size} bytes")

    # Verificación de carga y predicción
    recuperado = joblib.load(OUTPUT_FILE)
    est = recuperado['estimator']
    test_pred = est.predict(features([len(y)]))[0]
    assert np.isclose(test_pred, predicciones_12m[0]), "Error de consistencia en predicción deserializada"
    print(f"[OK] Verificación de deserialización con joblib.load(): EXITOSA (Predicción mes +1: Bs {test_pred:.2f})")
    return OUTPUT_FILE

if __name__ == '__main__':
    entrenar_y_exportar()
