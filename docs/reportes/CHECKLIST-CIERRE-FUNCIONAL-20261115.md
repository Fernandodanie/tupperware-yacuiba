# Checklist — cierre funcional TupperWare Yacuiba v2 (15/11/2026)

`PASS` significa **ejecutado** con resultado verificable; `PENDIENTE` o `NO EJECUTADO` no significan aprobado.

| Criterio | Estado | Evidencia / limitación |
|---|---|---|
| Script SQL valida secreto definido y longitud >=16 antes del rol | **PASS estático** | Inspección de orden de `crear-rol-lectura-ml.sql` y prueba automática |
| Bash no envía secreto en argv y transmite base64 por stdin | **PASS simulado** | pytest con Docker simulado y captura de argv/stdin |
| PowerShell no envía secreto como argumento | **PASS estático** | pytest inspecciona el script; `pwsh` no disponible |
| Sin terminal/clave corta el wrapper Bash no altera rol | **PASS local de wrapper** | `tests/test_rol_ml_scripts.py`, sin Docker |
| Rechazo real de ausente, vacío y corto sin alterar el hash en PostgreSQL | **NO EJECUTADO** | Test opcional en clúster aislado, falta `psql`/PostgreSQL |
| Contraseña válida rota hash y mantiene privilegios mínimos en PostgreSQL | **NO EJECUTADO** | Test de integración opcional, exige DSN de clúster desechable |
| Consulta `contraseña configurada` no imprime hash | **PASS estático** | SQL de creación y verificación; ejecución SQL pendiente |
| Panel muestra "solo pedidos entregados" y nota `ML_DIAS_CIERRE` | **PASS local** | HTML revisado y Playwright 6/6 con mocks |
| Identifica Ventas reales vs. Datos sintéticos de demostración | **PASS local** | Playwright del panel; no validado contra PostgreSQL real |
| Guía de 10 pasos Windows + Bash con evidencia y plantilla | **PASS documental** | `docs/VALIDACION-FINAL.md` |
| README, VERSION, DESPLIEGUE, PENDIENTES, PROGRESO y reporte | **PASS documental** | Archivos actualizados |
| Contratos y JS heredado intactos | **PASS local** | Comparación byte a byte con ZIP base |
| Pruebas automáticas locales | **PASS** | `26 passed, 1 skipped` batería conjunta, incluyendo panel Playwright y documentación |
| Revisión íntegra Docker en Windows propietario | **NO EJECUTADO** | Guía de validación para propietario |
| Datos privados, backups, .env y node_modules excluidos del ZIP | **PASS** | Inventario final de 336 archivos, filtros de exclusión y test CRC del ZIP |
| Plantilla final PASS/FAIL/NO EJECUTADO | **PASS documental** | Sección III de la guía |

**Resultado:** código entregado para aceptación; **no** declarar producción certificada sin la planilla del propietario. `ML_DIAS_CIERRE` mostrado en HTML usa el valor predeterminado 15: si el administrador usa otro, debe actualizar esa nota.


## Anexo — ajuste 17/11/2026

- [x] Paso 0 en PowerShell y Bash documentado y comprobado estáticamente.
- [x] Bucle PowerShell preserva `$i`; lecturas `.sql` especifican `-Raw -Encoding UTF8`.
- [x] Test local de tablas faltantes previo a modificación del rol: protección implementada (sin ejecución PostgreSQL).
- [x] 29 pruebas de regresión aprobadas, 2 omitidas.
- [ ] Validación real con PostgreSQL aislado, `pwsh` y Docker pendiente.

Ver `CHECKLIST-AJUSTE-FINAL-20261117.md`.
