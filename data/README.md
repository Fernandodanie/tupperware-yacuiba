# Etapa 2 · Dataset sintético y EDA de Tupperware Yacuiba

> **Todos los clientes, ventas, nombres de productos, categorías y precios son SINTÉTICOS.** No contienen información de clientes del negocio ni nombres del respaldo QA. Son datos para ensayar el flujo de análisis, no estadísticas ni catálogo oficial.

## Requisitos

**Python 3.12 o superior** y los paquetes con versiones fijadas en `data/requirements.txt`. Ejecutar los comandos desde la raíz del proyecto (el directorio que contiene `data/`). Las versiones del archivo se probaron ejecutando el pipeline con Python 3.13.5; la instalación aislada en este entorno no fue posible porque PyPI no resolvió por DNS (véase el reporte).

### Crear un entorno virtual aislado

Linux / macOS:

```bash
python3 -m venv .venv
source .venv/bin/activate
python -m pip install -r data/requirements.txt
```

Windows PowerShell:

```powershell
py -3.12 -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r data/requirements.txt
```

`py -3.12` puede sustituirse por cualquier Python instalado de versión 3.12 o superior. No cambies versiones fijadas sin comprobar su compatibilidad.

## Catálogo y descuentos

El archivo `data/metadatos/catalogo_base.csv` contiene **36 productos completamente ficticios**, distribuidos entre **conservacion, cocina, loncheras, botellas y servir**. Incluye un **precio expresamente asignado por producto**, en bolivianos; no hay selección cíclica de precios ni anclas de QA. `origen=sintetico` en todas las filas. Si el propietario proporciona un catálogo autorizado, habrá que preparar una versión separada y revisar los supuestos; no se reemplaza automáticamente.

`data/metadatos/descuentos_base.txt` guarda solo porcentajes de descuento. El dataset se puede generar sin una base SQLite, utilizando el archivo entregado o los valores de respaldo en `parametros.yaml`. **Opcionalmente**, para recuperar únicamente porcentajes activos desde un respaldo local (fuera del ZIP y de Git):

```bash
python data/scripts/extraer_catalogo_base.py --sqlite "/ruta/segura/dev.db..bak"
```

El extractor usa una copia temporal consistente y `sqlite3.set_authorizer`: **solo permite SELECT de `Cupon.porcentajeDescuento` y `Cupon.activo`**, no consulta tablas `Producto`, `Categoria`, `Usuario` ni otras. Jamás exporta códigos de cupón. Solo produce `descuentos_base.txt`; no altera el catálogo sintético.

## Pipeline reproducible

```bash
python data/scripts/generar_dataset.py --seed 42
python data/scripts/limpiar_dataset.py
python data/scripts/validar_dataset.py
python -m pytest data/tests -q
jupyter nbconvert --to notebook --execute data/notebooks/eda_clientes_ventas.ipynb --output eda_clientes_ventas.ipynb --output-dir data/notebooks --ExecutePreprocessor.timeout=180
python data/scripts/generar_informe.py
```

La semilla fija reproduce los cuatro archivos de `raw/` byte a byte (tres CSV y el manifiesto). Los IDs de `cliente_id`, `producto_id`, `pedido_id` y `venta_id` empiezan en **100001**. El período es **noviembre de 2023 a octubre de 2026**. `web` solo está disponible desde **2026-06-07** y el descuento se aplica **por pedido** a todas sus líneas.

### Limpieza basada en reglas, no en el manifiesto

`limpiar_dataset.py` **nunca lee** `raw/_manifiesto_defectos.json`. Detecta y registra por sí mismo:

| Error | Regla / tratamiento |
|---|---|
| Zona vacía | Reemplazar por `Sin especificar` y registrar imputación |
| Variantes de categoría | Normalizar espacios y mayúsculas contra las cinco categorías canónicas; rechazar categorías desconocidas |
| Fecha no ISO | Interpretar `DD/MM/YYYY`, `DD-MM-YYYY`, `YYYY/MM/DD`, ISO y fecha/hora ISO; normalizar a `YYYY-MM-DD` |
| Fila duplicada | Deduplicar por `venta_id` **solo si su contenido es idéntico**; conflictos no idénticos provocan error |
| Cantidad sospechosa | Fuera del rango **1–4** definido para el simulador: **excluir la línea** y documentarla |
| Precio sospechoso | Fuera de ±30 % del precio esperado según el catálogo y su ajuste histórico de 0,4 % mensual: **excluir la línea** y documentarla |
| Total incorrecto | Recalcular con `cantidad × precio_unitario_bs × (1 − descuento_pct/100)` y redondeo a 2 decimales |

**No se inventan cantidades ni precios originales**. La exclusión de una línea reduce ligeramente el volumen final y puede dejar sin líneas algún pedido sintético; las tablas de salida se vuelven a validar. En datos reales los casos requerirían revisión humana, no esta política de ejemplo.

El limpiador genera los cinco CSV procesados en un **directorio temporal paralelo**, los valida y luego sustituye el directorio completo con respaldo y reversión si falla el intercambio. De este modo un error de parseo, transformación o validación **no deja un conjunto `processed/` parcialmente escrito**. El log y el resumen de limpieza se escriben con reemplazo atómico por archivo. No hay garantías de transacción multiarchivo contra un apagón entre el reemplazo de `processed/` y el de los reportes.

El manifiesto de defectos **solo se usa en las pruebas** para comparar tipo/archivo/ID/campo de cada detección, identificar falsos positivos y verificar que no falte ninguna. Una prueba adicional inyecta seis defectos **no declarados** en el manifiesto y comprueba que el limpiador los detecte sin acceso a él.

## Archivos de salida

- `raw/{clientes,productos,ventas}.csv` + `_manifiesto_defectos.json`: datos sintéticos con errores deliberados; el manifiesto describe la inyección para las pruebas.
- `processed/{clientes,productos,ventas}.csv`: contratos originales de la sección 7.3.
- `processed/serie_mensual.csv` (36 filas) y `serie_mensual_categoria.csv` (**180 filas**, 36 × 5 categorías) para predicción.
- `reports/log-limpieza.csv`: `evento_id`, `tipo`, `archivo`, `registro_id`, `campo`, `antes`, `despues`, `accion`. Los IDs son del **detector**, independientes del manifiesto.
- `reports/resumen_limpieza.json`, `reports/resumen_eda.json`, `reports/informe-eda.md` y `reports/figuras/*.png`.
- `docs/mapeo-al-esquema.md` y `diccionario-de-datos.md`: equivalencias, metadatos y limitaciones.

## Supuestos estadísticos y límites

`parametros.yaml` contiene perfiles (20/50/30 %), canales, zonas genéricas, demanda mensual, crecimiento, precios históricos y pesos por categoría. En febrero favorece loncheras y botellas; en mayo y diciembre aumenta la preferencia por productos para servir. Se conservan efectos de demanda total por temporada aparte de los pesos por categoría. **Estas relaciones son supuestos**, no hallazgos del negocio.

El notebook calcula STL, estacionalidad, Pareto, RFM, cohortes, canales y validación con origen móvil de la referencia *seasonal naive*. El informe tiene un apartado obligatorio **«Qué se puede y qué no se puede concluir»**. Para la Etapa 5 se recomienda `DATA_SOURCE=csv`; no cargar datos sintéticos a PostgreSQL de producción.
