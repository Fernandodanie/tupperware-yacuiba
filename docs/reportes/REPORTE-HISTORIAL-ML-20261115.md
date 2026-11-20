# REPORTE — Revisión de historial y lectura ML (15/11/2026)

## 1. Resumen

Se corrigió el ejemplo `ML_DATABASE_URL` para el rol `ml_lectura` y libpq.
Se implementó periodización de ventas en `America/La_Paz`, cierre configurable
`ML_DIAS_CIERRE`, historial real independiente del pronóstico, estimación
preliminar optativa sin métricas y controles de lectura PostgreSQL. El panel
muestra historia real aunque haya menos de 24 meses y separa las demostraciones
sintéticas. Se incorporó Playfair Display normal 600 para latin y latin-ext.

**No se modificaron bases del propietario, migraciones Prisma, URLs de API existentes
ni JS heredado; solo el JS autorizado del nuevo panel de predicción.**

## 2. Archivos y alcance

- `.env.example`, `docker-compose.yml`, `ml-service/requirements.txt`, `frontend/Dockerfile`, `frontend/css/local-fonts.css`.
- `ml-service/app/db_adapter.py`: conversión UTC→Bolivia dentro del SQL, fecha
  local también en Python, límite de cierre del mes, prorrateo por pedido
  entregado, meses sin ventas, primer mes excluido.
- `ml-service/app/model.py`, `ml-service/app/main.py`: `GET /history` para CSV y
  PostgreSQL, resumen económico, 0/10/25 meses, `ML_ESTIMACION_PRELIMINAR`.
- `backend/src/modules/predicciones/predicciones.routes.js`: GET
  `/api/admin/predicciones/historial`, JWT ADMIN obligatorio, timeout 10 s,
  parámetros validados y respuesta 503 sin revelar secretos.
- `frontend/admin/predicciones.html`, `frontend/js/predicciones.js`: histórico
  de fuente efectiva, cards descriptivas, meses restantes, gráfico de
  seasonal naive preliminar y segundo gráfico para demo sintética independiente.
- `scripts/crear-rol-lectura-ml.{sql,sh,ps1}`: contraseña por entorno con
  `\getenv`, nunca en `-v`/argv; `scripts/verificar-rol-ml.{sql,sh,ps1}` nuevos.
- `tests/integracion/test_ml_postgres.py`: integración optativa **solo** en base
  desechable terminada en `_ml_test` con datos ficticios; prueba SQL distinto,
  permisos de PII, 0/10/25 meses. Sin base configurada: no se ejecuta.
- Nuevos tests de Python, Node y Playwright; actualización de pruebas antiguas
  para contrato aditivo. README y cuatro documentos de seguimiento actualizados.

## 3. Cómo probarlo, con evidencias

| Comando ejecutado en el proyecto | Resultado real |
|---|---|
| `PYTHONPATH=ml-service pytest -q ml-service/tests` | **21 passed** |
| `node --test backend/tests/predicciones-historial.node.test.js` | **4 passed**, router REAL con transporte/autorización simulados |
| `PYTHONPATH=ml-service pytest -q tests/browser/test_historial_predicciones_playwright.py tests/browser/test_fuente_predicciones_playwright.py tests/browser/test_predicciones_playwright.py` | **14 passed**, Chromium + HTML/JS REAL con fetch simulado |
| `PYTHONPATH=ml-service pytest -q tests/test_migracion_sqlite.py tests/test_endurecimiento.py tests/test_rol_ml_scripts.py tests/test_ml_env_urls.py` | **11 passed, 1 skipped, 10 subtests passed**; libpq omitido por falta de psycopg |
| `PYTHONPATH=ml-service pytest -q tests/test_procesar_imagenes.py` | **28 passed** |
| `PYTHONPATH=ml-service pytest -q tests/test_revision_real_ml.py` | **4 passed** (recuento incluido en otros bloques durante la auditoría) |
| `bash -n scripts/{crear-rol-lectura-ml,verificar-rol-ml}.sh` | Sintaxis válida |
| `node --check frontend/js/predicciones.js` y `node --check backend/src/modules/predicciones/predicciones.routes.js` | Sintaxis válida |

La batería Python general se intentó con un único comando, pero **no terminó
antes del timeout**. Se repitieron los componentes importantes por separado;
no se registra el intento general como aprobado.

### No ejecutado y motivo

1. `psycopg.conninfo.conninfo_to_dict`: la prueba `tests/test_ml_env_urls.py`
   usa realmente libpq, pero se **omitió**: `psycopg` no está instalado y PyPI
   no se pudo alcanzar por DNS. Existe además comprobación estática aprobada
   de ejemplos (NO es equivalente a libpq).
2. `tests/integracion/test_ml_postgres.py`: **no ejecutada**; falta
   `TUPPERWARE_TEST_PG_DSN`, `psql` y PostgreSQL. La invocación aislada
   devuelve `skipped` (pytest exit code 5 cuando no se coleccionan tests).
3. Docker `build`, `compose config --quiet`, endpoints contra PostgreSQL y permisos
   efectivos: **no ejecutados**; Docker no está disponible aquí.
4. Build y existencia física de los **18 WOFF2** con `@fontsource`:
   **no ejecutado**; requiere Docker/red. Se comprobaron las rutas
   y declaraciones CSS estáticamente.
5. Ejecución real PowerShell de scripts de rol: no ejecutada; PowerShell ausente.

### Comandos para el propietario (NO ejecutados aquí)

```bash
# Desde la raíz, conservando el .env privado y los volúmenes.
docker compose config --quiet
docker compose build --no-cache frontend backend ml-service
docker compose up -d
docker compose ps
./scripts/crear-rol-lectura-ml.sh
./scripts/verificar-rol-ml.sh
# Validación del DSN de ejecución sin mostrar contraseña:
docker compose exec -T ml-service python -c "import os; from psycopg.conninfo import conninfo_to_dict; d=conninfo_to_dict(os.environ['ML_DATABASE_URL']); assert d['user']=='ml_lectura' and d.get('sslmode')=='disable'; print('DSN ML válido')"
```

PowerShell: `.\scripts\crear-rol-lectura-ml.ps1` y
`.\scripts\verificar-rol-ml.ps1`. Para la integración SQL crea antes una
**nueva BD desechable** `_ml_test`, configura el DSN autorizado y sigue
`docs/DESPLIEGUE.md`. Nunca apuntes la prueba integrada a producción.

## 4. Decisiones

- `DATA_SOURCE=csv` sigue siendo el valor por defecto; no se importan
  CSV sintéticos en bases de clientes.
- Ventas: solo `ENTREGADO`; excluir el primer mes con entregas por posible
  falta de información; los meses posteriores sin ventas se rellenan con cero.
- `creadoEn` es `TIMESTAMP` UTC en Prisma: en SQL se usa
  `(p."creadoEn" AT TIME ZONE 'UTC') AT TIME ZONE 'America/La_Paz'` antes de
  obtener la fecha/mes del negocio. `hoy` se calcula en Bolivia.
- Con `ML_DIAS_CIERRE=15`, octubre se consolida a partir del **15 de
  noviembre** (fecha local), y no se consideran pedidos abiertos viejos.
- `Pedido.descuentoAplicado` se trata como importe Bs prorrateado, no porcentaje.
- Historial se consulta por separado del pronóstico; las fuentes no se mezclan.
  Con 12–23 meses de datos reales se puede mostrar una estimación preliminar
  seasonal naive, sin métricas ni validación, solo con el flag optativo.
- El rol PostgreSQL sigue siendo de lectura por **columna**, no por tabla
  completa de Pedido: evita teléfonos, nombres y direcciones.
- `tzdata==2026.6` fijado para garantizar `America/La_Paz` en Docker Linux
  mínimo. Instalación real pendiente del build.

## 5. Compatibilidad y contratos

- Se conservan `GET /health`, `POST /predict`, `POST /train`, `GET
  /api/admin/predicciones` y `POST /api/admin/predicciones/reentrenar`.
- Única ampliación: `GET /history?agrupar_por=total|categoria` (ML) y
  `GET /api/admin/predicciones/historial?agrupar_por=total|categoria` (ADMIN),
  cuyos campos nuevos son aditivos.
- Con <24 meses reales, historial visible sin pronóstico validado. Si se
  activa `DATASET_SINTETICO=true`, la simulación aparece separada.
- 18 fuentes declaradas: 8 Inter normal (4 pesos × 2 subconjuntos),
  6 Playfair normal (3 pesos × 2) y 4 Playfair cursiva (2 pesos × 2).

## 6. Discrepancias y límites

- El entorno de pruebas local no tiene Docker, PostgreSQL, `psql` ni psycopg.
- La confirmación previa del propietario de que Docker funcionó corresponde
  **a una versión anterior**, no a esta entrega.
- Las pruebas Playwright simulan el backend, sin validar sesiones reales de BD.
- Los comandos de roles evitan contraseñas en `ps` (argv), pero sus variables
  de entorno pueden ser observables por procesos privilegiados; usar un entorno
  restringido.

## 7. Pendientes y mejoras

- Validar `psycopg.conninfo_to_dict` desde Python con psycopg instalado.
- Ejecutar el ensayo SQL y de permisos solo en base `_ml_test`.
- Ejecutar build completo y probar en Docker real historial, corte de 15 días,
  reconexiones, los 18 WOFF2 y visibilidad del rol.
- Probar los scripts `.ps1` en Windows real.
- Revisar los datos del propietario cuando existan ventas reales suficientes;
  no confiar en un pronóstico de demostración para decisiones comerciales.

**Seguridad adicional:** la prueba SQL requiere
`TUPPERWARE_TEST_PG_ISOLATED_CLUSTER=CONFIRMO_AISLADO` en un CLUSTER de
PostgreSQL totalmente independiente; de otro modo aborta antes de escribir.
Los roles son globales a todo el cluster.

## 8. Verificación del paquete final

Se empaquetó solo el código y los recursos permitidos, sin `.env`, bases,
respaldos, `node_modules`, `__pycache__` ni imágenes QA. Integridad ZIP
verificada y todos los nombres son únicos. Se extrajo el ZIP en una carpeta
nueva y se repitieron:

```bash
PYTHONPATH=ml-service pytest -q ml-service/tests/test_historial.py tests/test_rol_ml_scripts.py tests/test_ml_env_urls.py tests/test_endurecimiento.py
# 15 passed, 1 skipped (el parser psycopg no está instalado)
node --test backend/tests/predicciones-historial.node.test.js
# 4 passed
PYTHONPATH=ml-service pytest -q tests/browser/test_historial_predicciones_playwright.py tests/browser/test_fuente_predicciones_playwright.py tests/browser/test_predicciones_playwright.py
# 14 passed
```

Esta reproducción **no sustituye Docker, libpq ni PostgreSQL reales**.
