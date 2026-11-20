# REPORTE — Revisión final de TupperWare Yacuiba v2 · 15/11/2026

## 1. Resumen (5 líneas)

Se corrigió Playfair Display cursiva (400/700, latin/latin-ext), HSTS progresivo y una cabecera redundante de Nginx.
La auditoría Chromium ahora cubre los menús, el FAQ y los banners, y registra cero muestras sin medir en sus estados de prueba.
`DATA_SOURCE=db` ya dispone de un adaptador para pedidos entregados, descuentos prorrateados y huecos mensuales.
Se implementaron rol ML de lectura por **columna**, umbral de 24 meses completos y etiquetado inequívoco de la fuente de datos.
No se importó dataset sintético ni se modificó una base comercial real.

## 2. Archivos principales creados y modificados

**Creados:** `ml-service/app/db_adapter.py`, `ml-service/tests/test_db_adapter.py`, `tests/browser/test_fuente_predicciones_playwright.py`, `tests/test_revision_real_ml.py`, `scripts/crear-rol-lectura-ml.sql`, `.sh`, `.ps1`, este reporte y checklist.

**Modificados:** `frontend/Dockerfile`, `frontend/css/local-fonts.css`, `frontend/css/responsive-v2.css`, `frontend/nginx.conf`, `Caddyfile`, `docker-compose.yml`, `ml-service/requirements.txt`, `ml-service/app/model.py`, `ml-service/app/main.py`, `frontend/admin/predicciones.html`, `frontend/js/predicciones.js` (**único JS de la página nueva de predicción autorizado**), `tests/browser/auditar_contraste.py`, `tests/test_endurecimiento.py`, `README.md`, `docs/DESPLIEGUE.md`, `docs/VERSION-INTEGRADA.md`, `docs/PENDIENTES-MEJORAS.md`.

**Sin eliminar archivos fuente ni cambiar Prisma, contratos CSV o rutas existentes**.

## 3. Comprobaciones ejecutadas y resultado

En la raíz del proyecto, con las dependencias Python ya instaladas en este entorno:

```bash
PYTHONPATH=ml-service python -m pytest -q tests/test_revision_real_ml.py ml-service/tests/test_db_adapter.py ml-service/tests/test_service.py tests/test_endurecimiento.py tests/browser/test_fuente_predicciones_playwright.py tests/browser/test_predicciones_playwright.py
```

**27 aprobadas** (incluye 8 de agregación DB, 6 de API ML, pruebas del panel real con HTTP simulado, 4 estáticas de la revisión y 5 de endurecimiento). El test del panel cubre `historial_insuficiente`, demo explícita y separación de fuentes. El test unitario de 24 meses prueba que ese umbral usa `seasonal_naive`, sin aplicar ETS con menos observaciones de las necesarias para origen móvil.

```bash
python tests/browser/auditar_contraste.py
```

**17 HTML × 2 anchos = 34 vistas; 669 textos medidos, 0 fallos, 0 indeterminados**. Resultado íntegro en `docs/reportes/auditoria-contraste.json`. Estados visitados: menú público (usa `header.js` real), nav admin desplazada en 5 posiciones, tablas con scroll horizontal, FAQ abierto (tres entradas sintéticas, CSS real), seis banners propios alternados sin cargar imágenes de terceros, desplazamiento medio/final. La posición de scroll general **se ejercitó**, pero **no se volvió a muestrear** el encabezado fijo durante scroll: su captura grande puede alterar las coordenadas; es una limitación explícita.

```bash
node --check frontend/js/predicciones.js
python -m py_compile ml-service/app/{main,model,db_adapter}.py tests/browser/auditar_contraste.py
```

Ambos terminaron sin error. Se comprobó que `local-fonts.css` declara 16 `@font-face` (Inter 4 pesos × 2 subconjuntos, Playfair normal e italic 400/700 × 2 subconjuntos), y que el Dockerfile copia los nombres correspondientes. **La presencia final de los WOFF2 depende del build Docker, no ejecutado aquí.**

## 4. Decisiones técnicas

- La base real solo considera **ENTREGADO**. Estados revisados: `NUEVO`, `EN_PROCESO`, `ENVIADO`, `ENTREGADO`, `CANCELADO`. Los pendientes y cancelados no son ventas concretadas.
- `Pedido.descuentoAplicado` se trata como **importe absoluto en Bs**, distribuido proporcionalmente al `ItemPedido.subtotal`; el neto no baja de cero. Se utiliza el subtotal histórico del ítem, no el precio actual del catálogo.
- El primer mes en que se registra un pedido y el mes en curso se consideran **incompletos y se excluyen** del recuento mínimo. Se rellenan con cero los meses cerrados sin pedidos entre ambos extremos.
- Para 24 meses exactos se entrena únicamente el modelo estacional ingenuo y se estima su error desde 12 meses iniciales. Con 25 o más meses se comparan los modelos existentes con origen móvil. Si el historial es inferior a 24 meses **no se entrena ningún modelo real**.
- Con historial insuficiente, la API devuelve `modo=historial_insuficiente` y `meses_historial`. Sin demo permite `predicciones=[]`, sin fallo del servicio. Si `DATASET_SINTETICO=true`, genera **solamente** el pronóstico CSV ficticio, con `fuente=sintetica`, aviso inequívoco y sin mezcla de series.
- El rol `ml_lectura` obtiene SELECT únicamente en columnas económicas de `Pedido`, `ItemPedido`, `Producto` y `Categoria`, evitando además las columnas personales presentes en `Pedido`. La consulta `SQL_VENTAS` se puede revisar íntegra en `ml-service/app/db_adapter.py`.
- Playfair Display normal/italic se conserva solo en pesos 400 y 700; otros pesos se resuelven por selección del navegador. No se distribuyen los archivos de fuente en el ZIP.
- HSTS comienza en `max-age=300` sin `includeSubDomains` ni `preload`, escalable manualmente a 86400 y 31536000.

## 5. Desviaciones y límites del contrato

Se preservan los campos del contrato 7.4; se agregan **solamente** `fuente`, `meses_historial` y `modo` como campos opcionales, además del `rmse` ya permitido. `datos_sinteticos` se conserva por compatibilidad con la entrega anterior. El `DATA_SOURCE=csv` existente sigue siendo el valor por defecto. El panel no muestra histórico sintético junto a una predicción real, pues el contrato actual no expone un endpoint de histórico real.

## 6. Qué NO se ejecutó aquí (comandos concretos para el propietario)

No hay Docker ni servidor PostgreSQL/psql disponibles para validar la base productiva. Tampoco se descargaron WOFF2 del registro npm en este entorno. **La afirmación del propietario de que la versión endurecida previa fue probada queda como validación externa, no comprobación de esta revisión.**

```bash
# Desde la raíz, con el .env privado existente; sin eliminar volúmenes
docker compose config --quiet
docker compose build --no-cache frontend ml-service
docker compose up -d
docker compose ps
# Comprobar WOFF2 (latin, latin-ext, 400/700 italic):
curl -I http://localhost:8080/fonts/playfair-display-latin-700-italic.woff2
# Solo cuando autorice conectar los datos reales y exista respaldo:
./scripts/crear-rol-lectura-ml.sh
# Windows: .\scripts\crear-rol-lectura-ml.ps1
# Configurar DATA_SOURCE=db y ML_DATABASE_URL en .env privado.
docker compose up -d --build ml-service
# Comprobar HTTPS si se despliega producción:
docker compose -f docker-compose.yml -f docker-compose.prod.yml config --quiet
curl -I https://TU_DOMINIO/
```

Debe verificarse el SQL `SQL_VENTAS` y los permisos SELECT por columna con el script SQL; pruebas esperadas: `Pedido.id=true`, `Pedido.telefono=false`, `Usuario.id=false`, `Direccion.id=false`, `LogAuditoria.id=false`. Probar predicción sin pedidos y con 1–23 meses, luego con datos **reales autorizados** de al menos 24 meses; no sustituir esta prueba por los fixtures sintéticos.

## 7. Pendientes y riesgos

- **Prioridad alta:** ejecutar los comandos anteriores en Docker/PostgreSQL real, validar credenciales del rol y no usar la cuenta propietaria para ML.
- **Prioridad alta:** verificar `npm install` de @fontsource 5.2.8 durante el build y las cabeceras de `/fonts/` por HTTP.
- **Prioridad media:** medir visualmente la cabecera fija durante scroll real y ejecutar pruebas de contraste con contenido de cliente autorizado, Lighthouse y fuente WOFF2 real. El auditor de FAQ usa respuestas simuladas.
- **Prioridad media:** revisar el criterio comercial: incluir únicamente pedidos `ENTREGADO` evita confundir solicitudes pendientes con ventas reales; validar esta definición con el propietario.
- **Prioridad media:** mantenimiento periódico de la base de series y reentrenamiento manual; documentar cambios en historial y si el plazo mínimo de 24 meses debe cambiar en futuras versiones.

**Estado:** entrega de código local probada en los límites indicados; no certificada en Docker/PostgreSQL real para esta revisión.

### Nota sobre la repetición final

Se ejecutó nuevamente la batería compuesta de 27 pruebas: **27 aprobadas**.
La repetición completa de `auditar_contraste.py` iniciada inmediatamente
después **no finalizó** en el tiempo permitido por este entorno; no se cuenta
como una segunda ejecución aprobada. El JSON guardado corresponde a la pasada
completa anterior (**669 medidos, 0 fallos, 0 indeterminados**), posterior a
los ajustes de interacción y recorte de contenedores. Desde esa pasada se
ajustaron los `@font-face` (sin variar reglas de color ni fondos) y se escribió
documentación. Se recomienda ejecutar nuevamente el auditor en el equipo
propietario antes de marcar la revisión visual como aprobada en Docker real.
