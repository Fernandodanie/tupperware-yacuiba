"""Renderiza el informe reproducible a partir de las métricas del notebook."""
import json
from pathlib import Path
from comun import BASE


def generar():
    r = json.loads((BASE / 'reports/resumen_eda.json').read_text(encoding='utf-8'))
    limp = json.loads((BASE / 'reports/resumen_limpieza.json').read_text(encoding='utf-8'))
    p = BASE / 'reports/informe-eda.md'
    est = '\n'.join(f"| {k} | {v['ventas_mensuales_promedio_bs']:,.2f} | {v['vs_promedio_pct']:+.2f} % | {v['ticket_promedio_bs']:,.2f} |"
                    for k,v in r['temporadas'].items())
    defs = '\n'.join(f'| {tipo} | {cuenta} |' for tipo,cuenta in sorted(limp['por_tipo'].items()))
    text = f'''# Informe exploratorio — clientes y ventas (100 % SINTÉTICOS)

**Periodo:** noviembre de 2023–octubre de 2026 (36 meses completos). **Fuente:** simulación de `data/scripts/generar_dataset.py` (`--seed 42`), con catálogo completamente sintético de 36 productos y cinco categorías, sin datos del respaldo QA; descuentos de ejemplo configurados. **No se usaron datos reales de personas ni pedidos.** Todas las cifras siguientes son artefactos de los supuestos del simulador, no resultados operativos del negocio.

## 1. Calidad, errores intencionales y reparaciones

- Clientes registrados: **{r['clientes_registrados']}**; compradores: **{r['clientes_compradores']}**; catálogo: **{r['productos']}** productos.
- Pedidos sintéticos: **{r['pedidos']}**; líneas limpias: **{r['lineas']}**; promedio **{r['lineas']/r['pedidos']:.3f}** líneas/pedido.
- Líneas de ventas en raw: **{limp['ventas_raw']}**, frente a **{limp['ventas_processed']}** después de eliminar duplicados exactos.
- Defectos detectados autónomamente: **{limp['detectados']}**; eventos del log: **{limp['corregidos']}**. Solo las pruebas comparan eventos con el manifiesto, por tipo, archivo, identificador y campo, sin falsos positivos.

| Tipo de defecto | Casos corregidos |
|---|---:|
{defs}

La limpieza convirtió fechas DD/MM/YYYY a ISO, normalizó etiquetas, imputó zonas ausentes como “Sin especificar”, eliminó duplicados y recalculó totales. Las **8 líneas atípicas** de cantidad o precio se **excluyeron** en lugar de inventar valores originales (política configurable); cada exclusión se registra en `log-limpieza.csv`. El limpiador no lee el manifiesto, y `processed/` se reemplaza por directorio completo solo cuando la validación terminó correctamente. El validador verifica las FK, fechas, IDs, descuentos, totales, período y series derivadas. Figura: [Calidad](figuras/01_calidad_datos.png).

## 2. Tendencia, ventas mensuales y estacionalidad

El total simulado para los 36 meses es **Bs {r['total_ventas_bs']:,.2f}**, con media mensual de **Bs {r['promedio_mensual_bs']:,.2f}**. El generador impone crecimiento de demanda esperado de **0,8 % mensual**, inflación de precios sintética de **0,4 % mensual**, más ruido en órdenes y composición de la canasta. No son parámetros estimados a partir del negocio.

La descomposición STL de periodo 12 mide una fuerza estacional aproximada de **{r['fuerza_estacional_stl']:.3f}** (0–1) en la serie artificial. Esta estacionalidad se introduce **por construcción** en `parametros.yaml`. [Serie, tendencia y STL](figuras/02_serie_tendencia_estacionalidad.png).

Diciembre tiene ventas simuladas **{r['diciembre_vs_promedio_pct']:+.2f} %** frente a la media mensual global (comparación descriptiva sin descontar crecimiento). La prueba de realismo compara específicamente los **pedidos detrendidos** mes a mes contra los multiplicadores normalizados; el máximo desvío es menor al límite ±10 % exigido. [Ventas por mes del año](figuras/03_temporadas.png).

## 3. Temporadas y ticket promedio

| Temporada | Ventas mensuales promedio (Bs) | Frente al promedio global | Ticket promedio (Bs) |
|---|---:|---:|---:|
{est}

Las etiquetas respetan exactamente febrero = regreso a clases; marzo = día del padre; mayo = día de la madre; noviembre/diciembre = navidad; resto = normal. Los promedios de temporada no implican causalidad real.

## 4. Categorías, productos y descuentos

El catálogo es **100 % sintético**: 36 productos con nombres y precios explícitos en bolivianos y cinco categorías plausibles (conservación, cocina, loncheras, botellas, servir). Los precios son ilustrativos, no una lista de precios del negocio. El generador aplica efectos por categoría coherentes con febrero (loncheras y botellas) y mayo/diciembre (servir), explícitos en `parametros.yaml`. No utiliza los nombres QA del respaldo.

Según la distribución artificial, los primeros **{r['numero_productos_pareto_80pct']}** de 36 productos acumulan al menos el 80 % de las ventas simuladas (Pareto). Se analiza también la composición por categoría y la diferencia descriptiva entre compras con descuento y sin descuento. Como la decisión de descontar y el valor de la canasta son sintéticos, **no puede inferirse un efecto causal** del descuento. [Categorías y Pareto](figuras/04_categorias_pareto.png).

## 5. Clientes, recompra, RFM y agrupamiento

De {r['clientes_registrados']} clientes generados, **{r['clientes_compradores']}** realizaron compras; **{r['clientes_recompra_pct']:.2f} %** de los compradores hicieron más de un pedido. El score RFM combina recencia en días respecto a 2026-10-31, frecuencia de pedidos y monto acumulado (Bs). Los grupos heurísticos permiten ejercitar estrategias distintas según comportamiento ficticio.

Se probaron k=2..5 con k-means sobre `log1p` de las variables estandarizadas. El mayor índice de silueta eligió **k={r['clusters_rfm']}**, sin asumir que sean segmentos válidos en la realidad. [Histograma y segmentos RFM](figuras/05_rfm_recompra.png).

## 6. Cohortes y retención

Cada cliente pertenece a la cohorte del mes de registro, y la retención mensual es el porcentaje de esa cohorte con alguna compra en el mes relativo. Se generó la matriz y se representa una selección de cohortes con 12 meses observables; las cohortes recientes no tienen aún todo el horizonte y no deben compararse indiscriminadamente. [Matriz de cohortes](figuras/06_cohortes_retencion.png).

## 7. Zonas y canales

Zonas empleadas: **Centro, Zona Norte, Zona Sur, Zona Este, Zona Oeste, Otra**, y **Sin especificar** tras imputación. Son genéricas: **no representan barrios comprobados de Yacuiba**.

Líneas vendidas por canal: {', '.join(k + ': ' + str(v) for k,v in r['conteos_canal_lineas'].items())}. Whatsapp es mayoritario por parametrización. El canal `web` aparece únicamente desde **2026-06-07**, fecha mínima documentada del sitio. [Zonas y canales](figuras/07_zonas_y_canales.png).

## 8. Referencia de predicción — baseline seasonal naive

Se ejecutó **validación con origen móvil** para los últimos **{r['baseline_origenes']}** meses. En cada origen se utilizó como pronóstico para el mes siguiente el mismo mes del año anterior, disponible ya en el pasado. No se entrenó con registros futuros. Resultados artificiales:

| Métrica | Seasonal naive |
|---|---:|
| MAE | **Bs {r['baseline_mae_bs']:,.2f}** |
| RMSE | **Bs {r['baseline_rmse_bs']:,.2f}** |
| sMAPE | **{r['baseline_smape_pct']:.2f} %** |

Con solo 36 puntos mensuales se recomienda evaluar inicialmente horizontes de hasta **{r['horizonte_recomendado_meses']} meses** (no una garantía de precisión). En la Etapa 5 debe compararse Holt-Winters y regresión de tendencia/temporadas con este baseline en particiones temporales equivalentes; conservar el baseline si gana. [Validación rolling-origin](figuras/08_baseline_rolling_origin.png).

## 9. Qué se puede y qué no se puede concluir

**Sí se puede:** verificar la reproducibilidad, la limpieza documentada, la consistencia de los contratos y si los métodos analíticos identifican la estacionalidad que el generador introdujo. El modelo seasonal naive y los datos de series ofrecen un ensayo técnico defendible para la Etapa 5.

**No se puede:** atribuir a Tupperware Yacuiba que diciembre venda más, inferir preferencias reales de clientes, presentar el catálogo sintético como inventario validado, determinar causalidad de cupones o declarar que el error del baseline predice la precisión en la operación real. Los resultados **solo recuperan supuestos de un generador**; con un histórico real habría que rehacer EDA y validar su uso consentido y anonimizado.

## 10. Próximos pasos y limitaciones

1. Solicitar catálogo y precios comerciales al propietario; hoy el catálogo y los precios son completamente sintéticos.
2. Sustituir supuestos por datos reales solo cuando se cuente con consentimiento y anonimización; mantener separado el ambiente productivo.
3. Conservar `DATA_SOURCE=csv` para ML mientras la Etapa 1 Docker/PostgreSQL no esté validada, y no cargar datos sintéticos a producción.
4. La instalación de dependencias en un venv aislado requiere acceso a PyPI o un almacén local de wheels; las pruebas realizadas y las limitaciones concretas se detallan en `docs/reportes/REPORTE-02.md`.

**Figuras:** ocho PNG, cada una con pie “Datos sintéticos · No representan ventas reales del negocio”.
'''
    p.write_text(text, encoding='utf-8')
    print('Informe generado:', p)


if __name__ == '__main__':
    generar()
