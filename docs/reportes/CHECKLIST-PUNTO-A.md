# Checklist · Punto de control A (13-11-2026)

**Leyenda:** `[x]` verificado ejecutando, `[~]` implementado/revisado pero no ejecutado en Docker real, `[ ]` no verificado.

## Login y seguridad

- [x] `backend/tests/control-a.node.test.js`: HTTP login ADMIN y CLIENTE, contraseña incorrecta, token manipulado y cliente→admin bloqueado; **9/9** pruebas del archivo ejecutadas con dependencias locales.
- [x] `backend/tests/seguridad-tokens.node.test.js`: **5/5** casos ejecutados.
- [x] `scripts/crear-admin.sh`, `scripts/crear-admin.ps1` y `backend/scripts/crear-admin.js` creados, con validación compartida del seed y bcrypt costo 12 (prueba con base simulada).
- [x] Las seis páginas administrativas incluyen consulta a `/api/auth/sesion`; una revisión textual confirmó que se conservaron los selectores y comprobaciones previas.
- [~] Alta/reinicio de un usuario administrador **en PostgreSQL real**; no hay servidor ni Docker disponibles.
- [ ] Error exacto de la instalación del propietario: falta captura, logs y confirmación del modo de carga de datos.
- [ ] Deshabilitación de las cuentas QA de la base real: operación **no ejecutada**.

## Imágenes y banners

- [x] Se inspeccionaron 21 originales y se documentó la regla de selección y descartes en CSV y Markdown.
- [x] Se procesaron 6 imágenes propias a 12 archivos WebP (principal/miniatura): verificación de dimensiones, formato, peso y nombres ejecutada.
- [x] `fuentes.csv`: 12 filas `origen=propia` y licencia `material del negocio` para principales y miniaturas; no usa imágenes QA.
- [x] Sharp: pruebas de firma real, MIME, bombas de píxeles, WebP, sRGB, ICC, EXIF, alfa, CMYK, recortes y límite de tamaño.
- [x] El seed de imágenes se ejecutó dos veces con un almacén simulado, sin duplicar, y rechazó el modo producción.
- [x] Nombres de banner `/uploads/banner/` en singular y compatibilidad de rutas heredadas preservados en código.
- [~] Borrado de imágenes ligadas a filas de PostgreSQL: implementado pero solo revisado estáticamente.
- [~] Subida/edición/borrado a través de controladores usando PostgreSQL real: no ejecutado.
- [ ] Las seis imágenes promocionales requieren aceptación visual/comercial del propietario antes de uso público.

## Regresiones y paquete

- [x] `python -m pytest -q data/tests/test_pipeline.py tests/test_procesar_imagenes.py`: **50/50 pruebas aprobadas**.
- [x] `NODE_PATH=... node --test backend/tests/control-a.node.test.js backend/tests/seguridad-tokens.node.test.js`: **14/14 pruebas aprobadas**.
- [x] Verificación estática de sintaxis JavaScript, archivos existentes y coherencia de nombres.
- [x] `python -m unittest discover -s tests -p test_migracion_sqlite.py -v`: **3/3** pruebas de migración SQLite aprobadas (no es PostgreSQL real).
- [x] Inventario de archivos del ZIP excluyendo claves, `.env`, bases, copias de seguridad, `node_modules`, imágenes QA y cachés.
- [x] Extracción limpia: **14/14 Node, 50/50 Python y 3/3 SQLite**; 9/9 CSV/JSON sintéticos SHA-256 idénticos y 12/12 WebP del seed válidos.
- [ ] `npm ci`, build Docker, migración PostgreSQL, pruebas end-to-end, backup/restore y persistencia: **no ejecutados**. Sin Docker/PostgreSQL ni acceso npm en este entorno.
- [ ] Punto B responsive, integrado final y Etapa 5: no iniciados.
