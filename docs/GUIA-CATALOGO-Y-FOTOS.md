# Guía operativa — catálogo sin fotos, contenido de la dueña y datos por temporada

> Esta es documentación **operativa** para el propietario, no el documento académico. No se ha ejecutado una carga sobre la base real del negocio.
>
> **Antes de comenzar:** haz un respaldo de PostgreSQL y de la carpeta/volumen `uploads`. No ejecutes `docker compose down -v` ni reemplaces el `.env` privado.

## Qué trae esta edición

- **54 productos con precio en Bs**, sin fotografía, reorganizados en **7 categorías con al menos tres artículos**. Archivo: `importaciones/catalogo-reorganizado/catalogo-bs-54-sin-fotos.csv`.
- El `estado=ACTIVO` del CSV permite ver los productos después de importar, **pero no confirma que precio y stock sean vigentes**. Revísalos antes de publicar: puedes cambiar `estado` a `BORRADOR` hasta aprobar cada ficha.
- **No** se incluyen fotografías QA ni los recortes candidatos de un catálogo de otro mercado. Las fotos de banners son independientes de las fichas.
- Se conserva el contenido original de **Sobre Nosotros**, el estilo anterior y una copia de la fotografía de la dueña, tanto en `frontend/images/duena-original.jpeg` como en `backend/seed-images/sobre-nosotros/`. La página tiene un fallback si su archivo del volumen no está disponible.
- Las **134 cuentas del Excel son de demostración**. Se pueden usar como cuentas funcionales en una base universitaria aislada, pero no son clientas reales verificadas, y sus compras no deben presentarse como ventas observadas del negocio.

## 1. Revisar las categorías

| Categoría | Productos |
|---|---:|
| Conservación y herméticos | 21 |
| Cocina y microondas | 11 |
| Mesa y bebidas | 8 |
| Botellas y termos | 4 |
| Organización y accesorios | 4 |
| Loncheras y viandas | 3 |
| Ecológicos y reutilizables | 3 |
| **Total** | **54** |

El importador identifica cada ficha por nombre y categoría. Si se encuentra **un producto con nombre único en otra categoría**, se mueve a la nueva categoría conservando **ID, favoritos e historial de pedidos**. Si hay nombres repetidos en varias categorías, se detiene para que los revise el administrador. La importación repetida no debe duplicar registros.

Las categorías antiguas sin productos activos se ocultan del selector público, pero **no se borran** de PostgreSQL. El panel administrativo sigue permitiendo revisarlas.

## 2. Respaldar antes de actualizar

En **PowerShell**:

```powershell
cd ruta\del\proyecto
.\scripts\backup-db.ps1
# Para preservar imágenes: identifica antes el volumen real de uploads.
docker volume ls --format '{{.Name}}' | Select-String 'uploads'
```

En **Bash**:

```bash
cd /ruta/del/proyecto
./scripts/backup-db.sh
docker volume ls --format '{{.Name}}' | grep uploads
```

**Importante:** `docker compose down` conserva los volúmenes; `down -v` los elimina. Para respaldar `uploads` usa la copia de seguridad de tu instalación o un contenedor temporal montado con el volumen en modo lectura. Si no sabes qué volumen corresponde a la tienda, no ejecutes comandos de borrado.

## 3. Importar el catálogo revisado

**PowerShell**, desde la raíz, después de revisar stock y precios:

```powershell
.\scripts\importar-catalogo.ps1 -Archivo 'importaciones/catalogo-reorganizado/catalogo-bs-54-sin-fotos.csv' -Simular
# Reemplaza 1 por el ID real del administrador autorizado.
.\scripts\importar-catalogo.ps1 -Archivo 'importaciones/catalogo-reorganizado/catalogo-bs-54-sin-fotos.csv' -AdminId '1'
```

**Bash**:

```bash
./scripts/importar-catalogo.sh importaciones/catalogo-reorganizado/catalogo-bs-54-sin-fotos.csv --simular
CATALOGO_ADMIN_ID=1 ./scripts/importar-catalogo.sh importaciones/catalogo-reorganizado/catalogo-bs-54-sin-fotos.csv
```

El ID `1` es **solo un ejemplo**. Usa el ID de un administrador válido. Repite con `--simular` primero. Compara conteos, después realiza la importación real **solo en la instalación respaldada y autorizada**. Revisa las siete categorías en el catálogo y los 54 productos en el administrador. Comprueba idempotencia repitiendo tras verificar los cambios; si ya existían productos de las categorías antiguas, verifica que las relaciones se mantuvieron.

## 4. Ocultar fotografías viejas sin destruir archivos

Las fotos de productos no forman parte del CSV. Si PostgreSQL aún contiene referencias antiguas, usa la herramienta de retiro **solo después de respaldar**:

```powershell
# Ensayo sin cambios
 docker compose exec -T backend node scripts/retirar-fotos-productos.js
# Aplicación autorizada (BORRA relaciones FotoProducto de la DB, NO los archivos):
 docker compose exec -T -e CONFIRMAR_RETIRAR_FOTOS=SI backend node scripts/retirar-fotos-productos.js --aplicar
```

```bash
# Ensayo
 docker compose exec -T backend node scripts/retirar-fotos-productos.js
# Aplicar bajo confirmación, solo cuando dispongas de backup
 docker compose exec -T -e CONFIRMAR_RETIRAR_FOTOS=SI backend node scripts/retirar-fotos-productos.js --aplicar
```

**No vuelvas a ejecutar `--aplicar` después de subir las nuevas fotografías**: quitaría también sus referencias. La herramienta nunca borra los archivos existentes de `uploads`, pero requiere confirmación porque cambia la base. Los productos sin foto muestran el marcador genérico.

## 5. Fotografías nuevas, una por una

Desde **Admin → Productos → Editar producto**:

1. Selecciona JPEG, PNG o WebP válido; verifica que sea una foto del artículo real y que tengas autorización para publicarla.
2. Guarda la foto individualmente. El servidor comprueba el contenido real, limita tamaño y píxeles, orienta por EXIF, convierte a WebP/sRGB y genera miniatura.
3. Comprueba la ficha pública y recarga la página. También prueba detener y volver a levantar la aplicación con `docker compose down` y `docker compose up -d` (**sin `-v`**): la foto debe permanecer.
4. El sistema conserva las referencias en PostgreSQL y los archivos en el volumen Docker `uploads`. **El ZIP del código no contiene las fotos futuras**: asegúrate de respaldar **tanto la base como `uploads`**.

La interfaz ofrece un control para quitar una foto concreta. El borrado individual sí elimina su archivo procesado. Las fotos propias de banners y de la dueña no forman parte de ese retiro.

## 6. Proteger la sección de la dueña

El frontend conserva el formato histórico y dispone de una imagen de respaldo. Si una base recién creada no tiene todavía el contenido de `SobreNosotros`, prueba primero la restauración **sin escribir**:

```bash
docker compose exec -T backend node scripts/restaurar-duena.js
```

Para restaurar únicamente si el registro está vacío:

```bash
docker compose exec -T backend node scripts/restaurar-duena.js --aplicar
```

La opción `--forzar` **no debe usarse** en instalaciones con contenido real ya actualizado sin una autorización y respaldo específicos. No uses el seed general para restaurar textos de la dueña.

## 7. Temporadas y recomendaciones de unidades

El análisis adicional de `Admin → Predicciones` usa **unidades por producto** y meses del año: verano (dic-feb), invierno (jun-ago), Navidad (nov-dic), regreso a clases (feb-mar), Día de la Madre (mayo). Compara consumo observado y nivel de inventario; la sugerencia de reposición requiere **24 meses de historial** y es orientativa, no una venta garantizada.

- `DATA_SOURCE=csv` (predeterminado): demuestra el algoritmo **con datos sintéticos** del EDA. No muestra stock real combinado con previsiones ficticias.
- `DATA_SOURCE=db`: lee solamente pedidos `ENTREGADO` con permisos mínimos de solo lectura. No mezcla las ventas sintéticas con las del comercio. Con menos de 24 meses indica “historial insuficiente”.
- Un nombre de producto o una temporada (p. ej. “contenedores de panetones en Navidad”) **no prueba una demanda real** sin pedidos observados. El panel muestra tendencias cuando existen datos; no asigna aumentos imaginarios.

## 8. Mejoras empresariales incluidas

- **Clientes y stock**: panel administrativo con segmentos RFM (nuevos, fieles, en riesgo), alertas de inventario; mensajes WhatsApp únicamente como borrador sujeto al envío manual.
- **Productos relacionados**: recomienda co-compras únicamente cuando existen suficientes pedidos entregados en común; si no, utiliza similitud por categoría sin atribuir una relación estadística no demostrada.
- **Pedidos**: seguimiento existente con estados y enlace de WhatsApp para aviso manual; control de reserva de stock por transacción con condición `stock >= cantidad` para reducir sobreventa por concurrencia; la cancelación devuelve unidades una vez.
- **PWA**: archivos para instalar el sitio y utilizar contenido público almacenado localmente; no guarda tokens ni datos de clientes en caché.
- **Calidad de ingeniería**: OpenAPI, GitHub Actions con PostgreSQL de ensayo, pruebas de concurrencia simulada, monitoreo de errores del modelo en meses posteriores.

## 9. Validaciones que requieren el equipo del propietario

1. `docker compose config --quiet` y `docker compose build --no-cache`.
2. Login por rol, creación y edición de un producto **sin foto**, publicación y filtros por categoría.
3. Subir una foto real de un producto y reiniciar contenedores; comprobar persistencia.
4. Importar catálogo dos veces y comparar IDs; comprobar productos anteriormente movidos entre categorías.
5. Crear dos pedidos concurrentes de un único artículo con stock 1; solo uno debe confirmarse, sin stock negativo. Probar cancelación y recuperación del stock.
6. Confirmar que Sobre Nosotros mantiene el retrato histórico y los banners no se alteraron.
7. Ejecutar las suites automáticas de Node, Python y las pruebas Playwright en un navegador real, además de una revisión manual en teléfono físico.

**No se han ejecutado las operaciones Docker/PostgreSQL de esta guía en el entorno de elaboración.**
