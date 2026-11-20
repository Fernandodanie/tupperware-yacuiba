# Servicio de predicción — datos sintéticos

Servicio FastAPI privado dentro de Docker. Por defecto `DATA_SOURCE=csv` y el directorio `data/processed` se monta en modo solo lectura. Los datos sintéticos **no se insertan en PostgreSQL**. `DATA_SOURCE=db` es opcional y está implementado a través de `app/db_adapter.py`: requiere `ML_DATABASE_URL` con el rol `ml_lectura` de permisos restringidos. Con menos de 24 meses completos devuelve `modo=historial_insuficiente`, sin entrenar. El panel solo usa la demo CSV cuando `DATASET_SINTETICO=true`; no combina series. La consulta SQL y los pasos se documentan en `docs/DESPLIEGUE.md`. La conexión PostgreSQL real **no se ejecutó en este entorno**.

## Entrenamiento y método

- Serie de 36 meses completos (2023-11 a 2026-10), y cinco categorías simuladas.
- Origen móvil con 24 meses de entrenamiento inicial y 12 pronósticos a un paso; en cada origen solo se entrena con el pasado disponible.
- Compara *seasonal naive* (mismo mes del año anterior), Ridge con dummies del mes y tendencia, Holt-Winters aditivo y multiplicativo. Selecciona sMAPE mínimo solo si supera al mejor anterior por al menos 0,25 puntos porcentuales; en caso contrario conserva la opción más simple.
- Calcula MAE, RMSE, sMAPE y el sMAPE del baseline. Intervalo = pronóstico ± percentil 90 de los residuos absolutos de validación, truncado a cero. Es un intervalo empírico aproximado, no una garantía de cobertura estadística.
- Persiste en `/app/models/metadata.json` la versión, métricas, fecha, método seleccionado, error y los próximos 12 pronósticos por grupo. Esa representación entrenada **se conserva tras reinicios** en `ml_models` y cambia solo con `/train`.

El servicio responde `GET /health`, `POST /predict` con horizonte entre 1 y 12 y agrupación `total|categoria`, y `POST /train` con cabecera `X-Internal-Token`. Solo el backend debe consumirlo. El panel administrativo debe incluir el aviso de datos sintéticos cuando `DATASET_SINTETICO=true` (valor predeterminado).

## Pruebas locales

```bash
cd ml-service
python -m pip install -r requirements.txt
DATA_DIR=../data/processed MODEL_DIR=./models PYTHONPATH=. python -m pytest -q tests/
```

En PowerShell: `$env:DATA_DIR='../data/processed'; $env:MODEL_DIR='./models'; $env:PYTHONPATH='.'; python -m pytest -q tests/`.


### API adicional de historial

`GET /history?agrupar_por=total|categoria` devuelve `serie`, `fuente`,
`modo`, `meses_historial`, `meses_restantes`, `datos_hasta`, resumen económico
y opcionalmente `estimacion_preliminar` (seasonal naive sin métricas).
`DATA_SOURCE=db` utiliza solo `ML_DATABASE_URL` del rol `ml_lectura`.
Fecha local: `America/La_Paz`. Mes de venta consolidado solo desde
`último día del mes + ML_DIAS_CIERRE` (15 por defecto).
La predicción real necesita al menos 24 meses completos; CSV sigue siendo
el valor predeterminado. No se mezclan fuentes.

La dependencia `tzdata==2026.6` está fijada para garantizar que `zoneinfo`
encuentre `America/La_Paz` incluso en imágenes Linux mínimas sin base de husos
horarios del sistema. Su instalación por Docker está pendiente de validación.
