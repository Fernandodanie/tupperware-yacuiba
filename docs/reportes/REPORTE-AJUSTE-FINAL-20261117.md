# Reporte — ajuste final de validación (17/11/2026)

**Base:** `tupperware-yacuiba-v2-cierre-funcional-20261115.zip`. **Alcance:** documentación, prueba condicional del rol y lectura UTF-8 de SQL en PowerShell. Sin cambios funcionales, contratos, esquema, frontend o backend.

## 1. Resumen

- Se añadió **Paso 0** antes de los pasos 1 de PowerShell y Bash, con `docker compose ls`, detención identificada **sin `-v`** y verificación de puertos 8080/5432. No se detiene automáticamente ninguna instalación.
- El bucle PowerShell de 11 intentos captura `$i = $_` **fuera** del `try/catch`, y usa `$i` en ambas salidas.
- `tests/test_rol_ml_scripts.py` comprueba las siete tablas necesarias **antes de alterar roles**. Si `_ml_test` carece del esquema Prisma, hace `pytest.skip` con las tablas faltantes y explica cómo aplicar la migración inicial **solo en un clúster de ensayo aislado**. No reconstruye tablas silenciosamente.
- `crear-rol-lectura-ml.ps1` y `verificar-rol-ml.ps1` leen sus `.sql` con `Get-Content -Raw -Encoding UTF8`.
- Se actualizaron el documento de validación, los pendientes y los reportes de cierre. **No se tocaron datos ni servicios reales**.

## 2. Archivos modificados / agregados

Modificados: `docs/VALIDACION-FINAL.md`, `scripts/crear-rol-lectura-ml.ps1`, `scripts/verificar-rol-ml.ps1`, `tests/test_rol_ml_scripts.py`, `docs/PENDIENTES-MEJORAS.md`, `docs/reportes/REPORTE-CIERRE-FUNCIONAL-20261115.md` y `docs/reportes/CHECKLIST-CIERRE-FUNCIONAL-20261115.md`.

Nuevos: `docs/reportes/REPORTE-AJUSTE-FINAL-20261117.md` y `docs/reportes/CHECKLIST-AJUSTE-FINAL-20261117.md`.

## 3. Pruebas ejecutadas y evidencia

| Comando / verificación | Resultado obtenido |
|---|---|
| `PYTHONPATH=ml-service python -m pytest -q tests/test_cierre_documentacion.py tests/test_rol_ml_scripts.py ml-service/tests/test_historial.py tests/test_revision_real_ml.py tests/browser/test_historial_predicciones_playwright.py tests/integracion/test_ml_postgres.py` | **29 passed, 2 skipped**; casos del rol y panel correctos; las dos omisiones requieren un DSN de PostgreSQL. |
| `python -m pytest -q tests/test_rol_ml_scripts.py tests/test_cierre_documentacion.py` | **12 passed, 1 skipped** tras corregir una redacción en la guía. |
| `python -m compileall -q tests/test_rol_ml_scripts.py` | Código de salida 0; sintaxis Python correcta. |
| `bash -n scripts/crear-rol-lectura-ml.sh scripts/verificar-rol-ml.sh` | Código de salida 0; sintaxis Bash válida. |
| Inspección de `.ps1` y documentación | Los únicos dos `.ps1` que leen SQL incluyen `-Raw -Encoding UTF8`; la guía contiene dos Pasos 0 y el bucle usa `$i` en ambas ramas. |

La ejecución aislada de `tests/integracion/test_ml_postgres.py` produjo `1 skipped` con salida 5 porque se omitió el módulo antes de recolectar casos. La ejecución combinada del primer renglón tiene salida 0 y registra las dos omisiones correctamente.

## 4. No ejecutado y cómo probarlo

**NO EJECUTADO:** `psql`, PowerShell y Docker no están instalados en este entorno; por ello no se validó la omisión por tablas ausentes contra un PostgreSQL real, ni los comandos del Paso 0 en Windows, ni la lectura UTF-8 con el intérprete de PowerShell.

En un **clúster PostgreSQL desechable distinto del negocio**, configurar `TUPPERWARE_TEST_PG_DSN` (BD terminada en `_ml_test`) y `TUPPERWARE_TEST_PG_ISOLATED_CLUSTER=CONFIRMO_AISLADO`, instalar `psql` y `psycopg`, y ejecutar:

```bash
PYTHONPATH=ml-service python -m pytest -rv -q tests/test_rol_ml_scripts.py
```

- **BD `_ml_test` vacía:** se espera `SKIPPED` con lista de tablas faltantes; no debe cambiar el rol.
- **Con la migración inicial aplicada solo a esa BD:** se espera el test real de contraseñas (ausente, vacía, corta y válida), verificando hash intacto en casos rechazados.
- Para aplicar el esquema, usar `psql -X -v ON_ERROR_STOP=1 -f backend/prisma/migrations/20261112000000_postgres_initial/migration.sql` **después** de verificar las variables PG de un clúster de ensayo aislado. La guía incluye equivalente PowerShell.

Los **comandos del Paso 0** de detención de proyectos y comprobación de puertos se proporcionan para ejecución manual; no se han detenido instalaciones ni eliminado volúmenes.

## 5. Riesgos y decisiones

El rol PostgreSQL es **global al clúster**, aun si la base se llama `_ml_test`; jamás ejecutar este test sobre el clúster comercial. `down -v` no forma parte del nuevo Paso 0: solo puede autorizarse expresamente para datos de prueba. El proyecto del negocio no debe ser detenido por error.

## 6. Privacidad y alcance

No se accedió a bases de datos, `.env`, tokens ni contraseñas del propietario. ZIP final sin `.env`, archivos `.db`, `.bak`, `.dump`, dependencias instaladas, `.git`, caches o archivos temporales. **Sin alteración de JS existente, contratos ni esquema Prisma.**

## 7. Estado

Correcciones locales implementadas y probadas; **validación operativa PostgreSQL/PowerShell/Docker pendiente** de un entorno autorizado. Desarrollo funcional permanece cerrado.
