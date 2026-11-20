> **AVISO DE VERSIÓN — DOCUMENTO HISTÓRICO**: esta guía registra la primera preparación del Excel y **ya no es el procedimiento vigente**. El catálogo se reorganizó en siete categorías en `importaciones/catalogo-reorganizado/catalogo-bs-54-sin-fotos.csv`; los recortes candidatos del PDF ya **no se distribuyen ni deben importarse**. Utiliza la guía vigente [`GUIA-CATALOGO-Y-FOTOS.md`](GUIA-CATALOGO-Y-FOTOS.md) para nuevos despliegues. Se conserva este archivo solo para trazabilidad del proceso de decisión.

# Integración del Excel y el catálogo PDF — 17 de noviembre de 2026

## Resultado y clasificación de los datos

- **Fuente:** `tupperware_yacuiba_datos_ampliado.xlsx` y `Tupperware Tupper Tips 5 2026.pdf`, proporcionados por el propietario. Los originales no se incluyen en el ZIP.
- **Importante:** la hoja `Resumen` del Excel dice expresamente «datos de prueba para presentación» y «datos ficticios». **No se ha demostrado que las 134 cuentas sean clientas reales.**
- **Excel:** 4 categorías, 54 productos, 135 cuentas (1 ADMIN ficticia + 134 CLIENTE ficticias), 134 direcciones, 140 favoritos, 2 cupones, 198 pedidos (180 ENTREGADO, 15 CANCELADO, 3 NUEVO) y 421 ítems. Las relaciones internas quedaron comprobadas.
- **Credenciales:** la hoja `Usuarios` contiene contraseñas legibles. **No se incorporó ninguna** al paquete. Tampoco se incorporó la administradora ficticia. Los nombres, números de teléfono y direcciones originales se sustituyeron por identificadores y descripciones inequívocamente ficticias.
- **Precio:** `Productos.precio_Bs` se conserva en **bolivianos (Bs/BOB)**; **NO se usan precios MXN** en la tienda. Los precios **no están verificados**: para 30 artículos el propio Excel declara una estimación con factor 0,38 Bs/MXN, sin cotización oficial. El PDF tiene precios mexicanos **MXN**, que no son precios de Bolivia.
- **Peso argentino:** por ahora **no se publica ARS**, no se inventa una tasa ni se cambia el modelo `Producto.precio`. Para habilitarlo hacen falta fuente de cotización, política de actualización y aprobación del propietario.

## Archivos

| Archivo | Uso |
|---|---|
| `importaciones/excel-20261117/catalogo-bs-54.csv` | Importación oficial *manual*, 54 productos en `BORRADOR`, 4 categorías; sin fotos aprobadas |
| `importaciones/excel-20261117/Catalogo_Bs_para_revisar.xlsx` | Hoja editable para aprobar precios/stock; no representa autorización automática |
| `importaciones/excel-20261117/demo-sanitizado.json` | 134 cuentas ficticias, direcciones/favoritos/cupones/pedidos/ítems anonimizados para una **base separada** |
| `importaciones/excel-20261117/referencias-pdf-pendientes/*.webp` | 14 recortes **candidatos**, no públicos, a la espera de autorización comercial y revisión de texto/precios de las imágenes |
| `importaciones/excel-20261117/fuentes-referencias-pdf.csv` | Identificador Excel + página exacta del PDF + estado pendiente |

Las otras **40 fichas quedan sin foto** y utilizarán el marcador existente. No se presenta el recorte de una página de catálogo como una fotografía propia de stock.

## Paso 1 — Vista previa del catálogo sin modificar PostgreSQL

**PowerShell**, desde la raíz del proyecto:

```powershell
node backend/scripts/importar-catalogo.js importaciones/excel-20261117/catalogo-bs-54.csv --simular
node backend/scripts/importar-demo-excel.js importaciones/excel-20261117/demo-sanitizado.json --simular --confirmar-datos-ficticios
```

**Bash:**

```bash
node backend/scripts/importar-catalogo.js importaciones/excel-20261117/catalogo-bs-54.csv --simular
node backend/scripts/importar-demo-excel.js importaciones/excel-20261117/demo-sanitizado.json --simular --confirmar-datos-ficticios
```

Esperado: **54 filas válidas, cero escrituras**, y resumen de 134 clientes ficticios, 198 pedidos y 421 ítems, también sin escrituras.

## Paso 2 — Incorporar las cuatro categorías y los 54 productos

**Solo después de confirmar productos, precios, stock y disponibilidad.** Los 54 productos permanecen **BORRADOR** en el CSV para que no aparezcan como ofertas del negocio antes de la revisión. El importador existente crea categorías faltantes, compara por nombre + categoría y es idempotente.

Crear un respaldo **antes** de importar. No borrar datos ni utilizar `docker compose down -v`.

```powershell
# Windows: reemplazar ID_ADMIN por el ID de un administrador REAL
.\scripts\backup-db.ps1
.\scripts\importar-catalogo.ps1 -Archivo 'importaciones/excel-20261117/catalogo-bs-54.csv' -Simular
.\scripts\importar-catalogo.ps1 -Archivo 'importaciones/excel-20261117/catalogo-bs-54.csv' -AdminId ID_ADMIN
```

```bash
# Linux: CATALOGO_ADMIN_ID debe ser de un ADMIN real
./scripts/backup-db.sh
CATALOGO_ADMIN_ID=ID_ADMIN ./scripts/importar-catalogo.sh importaciones/excel-20261117/catalogo-bs-54.csv --simular
CATALOGO_ADMIN_ID=ID_ADMIN ./scripts/importar-catalogo.sh importaciones/excel-20261117/catalogo-bs-54.csv
```

Comprobar después el panel **Admin → Productos** y **Categorías**: cuatro categorías nuevas (si no existían), 54 productos en borrador, precios `Bs.`. Revisar la idempotencia repitiendo con el mismo archivo: no debe duplicar.

**No se ha ejecutado esta importación contra Docker/PostgreSQL del propietario.**

## Paso 3 — Imágenes del catálogo (pendiente de autorización)

El documento PDF tiene fotografías y textos de un catálogo **mexicano** de terceros. Se prepararon 14 recortes con referencia a su página y producto, **sin permisos de publicación verificados**. Algunas capturas pueden mostrar precios o texto MXN: revisar visualmente cada una para no publicar moneda extranjera ni información confundible.

Sin escribir archivos:

```bash
python scripts/preparar-fotos-catalogo.py
```

Una vez que el propietario **autorice el uso de los recortes, verifique su correspondencia y elimine precios MXN visibles**, se puede preparar localmente un CSV alternativo y las copias en `fotos/`:

```bash
python scripts/preparar-fotos-catalogo.py --confirmar-derechos-y-recortes
```

Esto **no carga** las imágenes en la web ni la base; únicamente prepara archivos. Importar luego el CSV alternativo siguiendo el Paso 2; Sharp generará las versiones WebP definitivas. Para las demás fichas, mantener el marcador existente hasta recibir fotografías propias. **No ejecutar la autorización por rutina.**

## Paso 4 — Clientes, pedidos, cupones, direcciones y favoritos de demostración

El Excel **NO es un padrón real**. Por seguridad, este paso está bloqueado en producción, y requiere una base PostgreSQL **separada**, cuyo nombre termine en `_demo` o `_test`, `NODE_ENV=development` y dos confirmaciones. Las credenciales generadas para los 134 clientes no se conocen ni quedan reutilizables. Los 2 cupones se crean inactivos con códigos ficticios.

Nunca ejecutar en el PostgreSQL del negocio. Para hacer una prueba en una instalación desechable, crear antes un **proyecto Compose aislado con su propio `.env`** y `POSTGRES_DB=tupperware_demo`; levantarlo, migrar, crear un administrador real de prueba e importar primero `catalogo-bs-54.csv` (con categorías y productos).

**Bash**, dentro del proyecto Docker *de demostración*, después de la importación de catálogo:

```bash
PERMITIR_DATOS_DEMO=SI CONFIRMAR_DATOS_DEMO=DATOS_FICTICIOS \
  ./scripts/importar-demo-excel.sh importaciones/excel-20261117/demo-sanitizado.json --importar
```

**PowerShell**:

```powershell
$env:PERMITIR_DATOS_DEMO = 'SI'
$env:CONFIRMAR_DATOS_DEMO = 'DATOS_FICTICIOS'
.\scripts\importar-demo-excel.ps1 -Datos 'importaciones/excel-20261117/demo-sanitizado.json' -Importar
```

La herramienta verifica en tiempo de ejecución el nombre real de la base que aparece en `DATABASE_URL` y no escribe si no termina en `_demo` o `_test`. La cuenta administradora del Excel **nunca se crea**. Al ejecutarla dos veces no debe duplicar filas; no modifica usuarios reales ni claves.

**Advertencia:** incluso los datos de prueba cambian tablas, totales y reportes de la base de demostración. Nunca usarlos como ventas reales en predicciones; mantener el servicio ML con los CSV sintéticos separados.

## Pruebas de regresión recomendadas después de cargar en Docker

1. `docker compose ps`: cuatro servicios sanos, sin pérdida de volúmenes.
2. Administrador: login, categorías, productos borrador, precios Bs y fotos autorizadas.
3. Cliente: registro/login de cliente **real en el entorno autorizado**, favoritos, direcciones, carrito, pedidos, cupones.
4. Verificar que importación repetida no duplica productos ni categorías.
5. Confirmar que los pedidos ficticios solo estén en `_demo`, jamás en la base real.
6. Ejecutar `docker compose exec backend npm test` si el contenedor tiene Jest de pruebas instalado; si no, ejecutar las pruebas Node locales con dependencias.
7. Comprobar `/api/health`, `/uploads`, reportes y predicciones. `DATA_SOURCE=db` no debe incluir las ventas ficticias en producción.

## Pendientes del propietario

- Confirmar cuáles de los 54 productos del Excel están **realmente disponibles**, sus **precios vigentes en Bs** y stock. De lo contrario, deben seguir en `BORRADOR`.
- Entregar un archivo separado de **clientes reales** y autorización explícita para migrarlos; nunca usar este padrón ficticio como clientes reales.
- Aprobar o reemplazar los recortes PDF por fotografías comerciales autorizadas, preferiblemente propias, sin precios MXN impresos.
- Decidir si desea visualizar **ARS**, con fuente y frecuencia del tipo de cambio.
- Ejecutar la importación sobre una copia de la base y documentar evidencia de cada flujo.
