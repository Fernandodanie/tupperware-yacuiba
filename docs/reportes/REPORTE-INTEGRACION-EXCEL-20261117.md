# Reporte — Incorporación preparada de Excel + catálogo PDF (17-11-2026)

## Resumen

Se creó un catálogo de 54 productos en Bs y 4 categorías, con estado inicial `BORRADOR`, listo para importación manual mediante el importador existente. Se preparó un conjunto ficticio **anonimizado** con 134 clientes, 134 direcciones, 140 favoritos, 2 cupones, 198 pedidos y 421 ítems para una **base separada de demostración**. Se generaron 14 imágenes candidatas desde el PDF, sin asociarlas automáticamente ni publicarlas. **La base del negocio NO fue modificada**.

## Procedencia y calidad de datos

- El Excel declara los datos como **ficticios**, incluidos nombres y cuentas de cliente. Existe una administradora de prueba y contraseñas en claro en el Excel de origen; no se incluyó ninguna de esas credenciales ni la administradora de prueba.
- No se copiaron teléfonos, nombres ni direcciones de clientas del Excel al JSON de demostración. Se generaron etiquetas `Cliente de demostración NNN`, teléfonos `DEMO_TW_NNNNNN` y direcciones inequívocamente ficticias. Los hash de contraseña se crean con aleatoriedad y bcrypt costo 10 al importar, sin imprimir el secreto.
- Los 54 precios del Excel están en **Bs**, pero el mismo Excel advierte que son valores de presentación y que en 30 productos utiliza una conversión MXN→Bs con factor no verificado. **No son precios comerciales confirmados**. La hoja de revisión permite aprobar cada uno.
- PDF: catálogo Tupper Tips 5/2026 de mercado mexicano, 117 páginas. Se recortaron 14 referencias de productos enlazados con página y código conocidos. Los derechos de difusión y algunos elementos de texto extranjero se deben revisar antes de su publicación.
- Los estados de los 198 pedidos ficticios son: 180 ENTREGADO, 15 CANCELADO, 3 NUEVO. La suma de subtotales de 421 ítems coincide con los pedidos; los favoritos apuntan a clientes/productos existentes; las direcciones apuntan a clientes presentes.

## Archivos nuevos

- `importaciones/excel-20261117/catalogo-bs-54.csv`
- `importaciones/excel-20261117/Catalogo_Bs_para_revisar.xlsx`
- `importaciones/excel-20261117/demo-sanitizado.json`
- `importaciones/excel-20261117/fuentes-referencias-pdf.csv`, `contacto-referencias-NO-PUBLICAR.jpg` y 14 WebP en `referencias-pdf-pendientes/`
- `backend/scripts/importar-demo-excel.js`, `importar-demo-excel-lib.js`, prueba Node
- `scripts/importar-demo-excel.sh`, `.ps1`, `scripts/preparar-fotos-catalogo.py`, prueba Python
- `docs/INTEGRACION-EXCEL-20261117.md`, reporte y checklist

Actualizados README raíz, `docs/VERSION-INTEGRADA.md`, `docs/PROGRESO.md` y `docs/PENDIENTES-MEJORAS.md`.

No se modificaron Prisma, endpoints API, archivos JS existentes ni configuración Docker. No se integraron datos personales originales ni los archivos XLSX/PDF originales en el ZIP.

## Pruebas ejecutadas

| Comando/acción | Resultado |
|---|---|
| `node --test backend/tests/importar-demo-excel.node.test.js` | **6/6 PASS**; incluye relaciones, anonimización, bloqueo de producción e idempotencia de doble importación con Prisma simulado |
| `python -m pytest -q tests/test_importacion_excel.py tests/test_rol_ml_scripts.py tests/test_ml_env_urls.py` | **16 PASS, 2 SKIP** (PostgreSQL real no disponible) |
| `python -m pytest -q tests/test_procesar_imagenes.py tests/test_migracion_sqlite.py tests/test_revision_real_ml.py` | **35 PASS + 10 subtests** |
| `node backend/scripts/importar-catalogo.js importaciones/excel-20261117/catalogo-bs-54.csv --simular` | **PASS**: 54 válidas, 0 escrituras |
| `node backend/scripts/importar-demo-excel.js importaciones/excel-20261117/demo-sanitizado.json --simular --confirmar-datos-ficticios` | **PASS**: todas las tablas esperadas; 0 escrituras |
| `python scripts/preparar-fotos-catalogo.py` | **PASS**: 14 referencias, 0 escrituras |
| `bash -n scripts/importar-demo-excel.sh` | **PASS** |
| `node --check` de JS en `backend/src/`, `backend/scripts/`, `frontend/js/` | **PASS**, sin errores de sintaxis |
| Visualización de mosaico de 14 referencias PDF | **Ejecutado**; se detectó texto del catálogo y por ello NO se publica automáticamente |

## No ejecutado / no aprobado

- Importación de las 54 filas y cuatro categorías contra PostgreSQL **real** (requiere confirmación de precios y un ADMIN real).
- Importación de los 134 clientes **ficticios** a base `_demo` o `_test` real; el test doble fue sobre Prisma simulado, no en PostgreSQL.
- Ejecución de los envoltorios PowerShell en Windows y Docker Compose; herramientas no disponibles aquí.
- Validación completa de flujos de UI con datos dinámicos/roles/autorización dentro del Docker del propietario.
- Autorización comercial y carga de los 14 recortes PDF; tampoco se copiaron automáticamente al volumen `uploads`.
- Cambio de precios en ARS (no hay tasa autorizada; por defecto Bs).

## Decisiones y riesgos

1. Ninguna cuenta `ADMIN` del Excel se importa ni se adopta su contraseña. Los datos privados o que parezcan personales no se incluyen.
2. Todos los precios quedan en Bs y estado BORRADOR, sin sugerir que sean tarifas oficiales o actuales.
3. La importación de demostración exige `NODE_ENV != production`, dos confirmaciones explícitas y una base cuyo nombre termine en `_demo`/`_test`.
4. Las imágenes recortadas no se usan en el sitio hasta comprobar derechos y que no muestren precios MXN, firmas, marcas de terceros o contenidos incorrectos.
5. La carga del catálogo existente es idempotente por nombre + categoría; la prueba real se hará sobre una copia y se compararán conteos antes/después, como indica la guía.
6. Las series sintéticas de ML continúan independientes de las ventas reales y de estos pedidos ficticios.

Ver la guía `docs/INTEGRACION-EXCEL-20261117.md` para comandos de importación y validación.

## Reproducción desde ZIP limpio

Se extrajo el paquete en una carpeta nueva y se ejecutaron nuevamente `node --test backend/tests/importar-demo-excel.node.test.js` (**6 PASS, 0 FAIL**), `python -m pytest -p no:cacheprovider -q tests/test_importacion_excel.py tests/test_rol_ml_scripts.py tests/test_ml_env_urls.py` (**16 PASS, 2 SKIP**), las dos simulaciones de importación y el procesador de imágenes en modo simulación. Todos devolvieron resultados esperados sin crear `fotos/` ni abrir conexión a PostgreSQL. Se registró también la regresión previa de **35 PASS + 10 subpruebas** de imágenes/SQLite/ML.
