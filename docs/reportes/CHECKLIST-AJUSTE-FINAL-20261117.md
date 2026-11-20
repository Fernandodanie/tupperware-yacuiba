# Checklist — ajuste final (17/11/2026)

`PASS` = ejecutado en el entorno local; `PASS estático` no significa prueba con PowerShell/PostgreSQL real.

| Criterio | Estado | Evidencia |
|---|---|---|
| Paso 0 antes del Paso 1 de PowerShell | **PASS documental** | `docs/VALIDACION-FINAL.md`; pruebas verifican 2 Pasos 0 |
| Paso 0 antes del Paso 1 de Bash | **PASS documental** | `docker compose ls`, `docker compose -p ... down` sin `-v`, `ss -ltn` |
| Verificación de puertos 8080 y 5432 con PowerShell | **PASS documental** | `Get-NetTCPConnection -LocalPort 8080,5432 -State Listen` |
| Bucle PowerShell conserva el índice en try y catch | **PASS estático** | `$i = $_` antes de `try`, `"$($i):"` en ambas ramas; prueba pytest |
| Lectura UTF-8 de SQL en los `.ps1` afectados | **PASS estático** | `Get-Content -Raw -Encoding UTF8`; test pytest |
| BD `_ml_test` sin tablas Prisma se omite con motivo | **PASS de código; NO EJECUTADO en PostgreSQL** | `to_regclass`, `pytest.skip`, sin crear rol; faltan `psql`/DSN |
| Prueba PostgreSQL con esquema migrado y hash del rol intacto | **NO EJECUTADO** | Requiere clúster aislado, credenciales de ensayo y psql/psycopg |
| Regresión de pruebas locales | **PASS** | `29 passed, 2 skipped` en batería conjunta |
| Sintaxis Python / Bash | **PASS** | `compileall` y `bash -n` salidas 0 |
| Ejecución real del PowerShell modificado | **NO EJECUTADO** | `pwsh` no disponible |
| Docker/puertos reales del propietario | **NO EJECUTADO** | No hay Docker en este entorno |
| Sin cambios funcionales ni contratos | **PASS estático** | No se editaron backend, frontend, esquema ni APIs |
| Limpieza, privacidad e integridad ZIP | **PASS tras empaquetado** | ZIP sin secretos, bases, dependencias ni cachés; CRC |

**Resultado:** ajuste documental y de prueba local listo; aceptación operativa sujeta a comprobar PowerShell y PostgreSQL aislado según la guía.
