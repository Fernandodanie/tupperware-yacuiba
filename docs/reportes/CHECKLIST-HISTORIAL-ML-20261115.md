# CHECKLIST — Revisión ML real, historial y fuentes (15/11/2026)

Se distingue **ejecutado**, **revisado estáticamente** y **pendiente**.

## A. URL psycopg
- [x] `.env.example` usa `ml_lectura`, `sslmode=disable`, sin `schema`.
- [x] Ejemplos README y guías actualizados, contraseña ficticia.
- [x] Prueba de sintaxis URL estática ejecutada.
- [ ] `psycopg.conninfo.conninfo_to_dict` ejecutado: **OMITIDO**, no hay psycopg.

## B. Adaptador y cierre
- [x] Conversión UTC→America/La_Paz, fechas locales probadas.
- [x] `ML_DIAS_CIERRE` predeterminado 15; fronteras 14/15 noviembre probadas.
- [x] Pedido entregado a 21:30 local del último día probó el mes correcto.
- [x] Estado `ENTREGADO`, descuentos prorrateados, meses sin ventas y pendientes viejos.
- [x] Historial 0/10/25 meses y umbral 24 probados con datos ficticios.
- [ ] SQL real contra PostgreSQL: **NO EJECUTADO**.

## C. Historial del panel
- [x] GET /history y proxy ADMIN, validación de parámetro y 503 probado.
- [x] Playwright con JS real: 0/10/25 meses, preliminar, dos fuentes separadas.
- [x] Resumen del último mes, promedio, mejor mes, categorías y meses restantes.
- [x] `ML_ESTIMACION_PRELIMINAR=false` por defecto y sin métricas si está activa.
- [ ] Interacción con PostgreSQL y tokens reales: **NO EJECUTADO**.

## D. Rol de lectura
- [x] Contraseña ausente de argv en prueba con Docker simulado.
- [x] SQL comprueba permisos económicos y prohíbe Usuario/Direccion/Auditoria/PII.
- [x] Scripts Bash/PowerShell de verificación incluidos.
- [x] Integración optativa aislada en base `_ml_test` y CLUSTER independiente implementada.
- [ ] Ejecución real psql, prueba real de privilegios y 0/10/25 meses:
      **NO EJECUTADO**.
- [ ] Script PowerShell ejecutado: **NO EJECUTADO**.

## E. Fuentes
- [x] Playfair normal 600 latin y latin-ext en Dockerfile y @font-face.
- [x] Recuento estático de 18 fuentes, tests actualizados.
- [ ] Descarga WOFF2 y build Docker: **NO EJECUTADO**.

## F. Entrega
- [x] ZIP limpio sin `.env`, `.db`, `.bak`, `node_modules`, cachés o secretos.
- [x] README, VERSION-INTEGRADA, DESPLIEGUE, PENDIENTES, REPORTE actualizados.
- [x] Pruebas independientes ML, panel, Node y archivos ejecutadas.
- [ ] Batería general continua de pytest: **no terminó antes del timeout**.
- [ ] Docker actualizado de esta revisión: **NO EJECUTADO**.

- [x] Reproducción de pruebas críticas desde ZIP extraído: 15 Python aprobadas,
      una omitida por dependencia, cuatro Node y catorce Chromium.
