# Reporte de Estabilización y Correcciones — TupperWare Yacuiba V3

**Fecha:** 17 de noviembre de 2026
**Objetivo:** Registro técnico de diagnóstico, correcciones aplicadas, comandos de validación y lista de pendientes para la defensa universitaria.

---

## 1. Tabla de Defectos Corregidos

| ID | Defecto Identificado | Archivo(s) Modificado(s) | Corrección Aplicada | Comando / Verificación | Resultado Obtenido | Limitaciones / Notas |
| :---: | :--- | :--- | :--- | :--- | :--- | :--- |
| **D0** | Caché agresiva y discordancia entre Opera normal e incógnito | `frontend/nginx.conf`<br>`frontend/sw.js` | Se configuró `Cache-Control: no-cache, must-revalidate` para `.css` y `.js` en Nginx. Se incrementó versión del Service Worker a `v3.1` con estrategia *network-first* para scripts y estilos. | `curl.exe -sI http://localhost:8080/css/admin.css` | HTTP 200 con `Cache-Control: no-cache, must-revalidate`. Fuentes mantienen caché inmutable de 1 año. | No afecta contenido estático multimedia que mantiene expiración estándar. |
| **D1** | Navegación inconsistente y recorte de pills en 8 páginas admin | `frontend/css/admin.css`<br>`frontend/css/responsive-v2.css`<br>`frontend/admin/*.html` | Unificación de `.admin-topbar` y `.topbar-nav`: sin saltos de línea forzados en escritorio, scroll horizontal interno suave en móviles, logo y orden institucional idéntico (11 opciones), y menú de usuario/logout estandarizado. | Comprobación HTTP en las 8 páginas: `dashboard`, `productos`, `pedidos`, `cupones`, `reportes`, `logs`, `predicciones`, `inteligencia`. | Las 8 páginas responden HTTP 200 con exactamente 11 pills ordenadas, sin desbordamiento horizontal global. | Compatible desde 360px hasta 1640px. |
| **D2** | Exportación PDF y Excel en Reportes fallaba por falta de JWT | `frontend/admin/reportes.html` | Se reemplazó el enlace `<a>.click()` por descarga autenticada vía `fetch()` con cabecera `Authorization: Bearer <admin_token>`, lectura de `Blob` y nombre extraído de `Content-Disposition`. | Descarga vía API autenticada y verificación con `curl` sin token. | Sin token: HTTP 401 Unauthorized. Con token: PDF (200, application/pdf, 1808 bytes) y Excel (200, application/vnd.openxmlformats-..., 6916 bytes). | Manejo de sesión expirada con alerta y redirección a login. |
| **D3** | Cupones sin autenticación y notificación toast deformada | `frontend/admin/cupones.html` | Se añadió guardia `checkAuth()` con redirección a login si no hay token ADMIN. Se delimitó `.admin-notification` con `max-width: 380px`, y se incorporó estado vacío amigable cuando hay 0 cupones. | Petición con y sin token, creación de cupón de prueba `PRUEBA2026` y posterior eliminación. | Cupón creado correctamente y eliminado tras prueba; estado vacío renderizado con mensaje claro sin toasts gigantes. | No deja cupones residuales en base de datos. |
| **D4** | Sección "Sobre Nosotros" quedaba en blanco por discordancia de ID | `frontend/admin/dashboard.html` | Se corrigió el ID del contenedor a `id="sobre-nosotros"` (coincidente con `data-section="sobre-nosotros"`), se integró `switchDashboardSection()`, soporte de `window.location.hash` y `hashchange`. | Acceso a `dashboard.html#sobre-nosotros` y consulta de `/api/sobre-nosotros`. | Se carga el texto oficial (429 caracteres) y la imagen persistente de la dueña sin excepciones JavaScript. | No modifica el texto institucional ni reemplaza la imagen histórica. |
| **D5** | Preguntas Frecuentes (FAQ) vacías en base de datos | Base de datos PostgreSQL (`Pregunta`) | Se cargaron 10 preguntas y respuestas frecuentes oficiales y provisionales para la tienda (compras, pagos, envíos Chaco/Yacuiba, garantías, cuidados, WhatsApp). | `Invoke-RestMethod http://localhost:8080/api/faqs` | Devuelve array ordenado de 10 preguntas visibles en formato JSON. | Se pueden editar, reordenar u ocultar desde el panel admin. |
| **D6** | Interfaz de Predicciones saturada de tecnicismos para el negocio | `frontend/admin/predicciones.html` | Reorganización visual: se priorizó al inicio la demanda estacional por producto e inventario actual (`#productos-estaciones`), seguida del comportamiento por temporada y gráfico de ventas; se compactó el aviso de datos sintéticos y se colocaron las métricas técnicas en un bloque inferior con explicación para la defensa. | Acceso al panel y llamada al endpoint `/api/admin/predicciones`. | Carga visual comprensible; controles y contratos de IDs existentes preservados (`#horizonte`, `#agrupar`, etc.). | El cálculo predictivo respeta la configuración `DATA_SOURCE=csv` o `db`. |

---

## 2. Conteos Actuales en Base de Datos

Medidos directamente sobre el contenedor `tupperware-yacuiba-db-1` (PostgreSQL 16):

| Tabla | Registros | Detalle |
| :--- | :---: | :--- |
| **Usuario** | 3 | 1 Administrador oficial (`70000000`), 2 clientes |
| **Categoria** | 9 | 7 categorías del catálogo V3 reorganizado + 2 base |
| **Producto** | 54 | 54 fichas oficiales con precios en bolivianos (Bs) |
| **Banner** | 6 | 6 banners propios WebP con miniaturas |
| **SobreNosotros** | 1 | Contenido histórico con imagen `duena-*.jpeg` |
| **Pregunta** (FAQ) | 10 | 10 preguntas frecuentes activas y ordenadas |
| **FotoProducto** | 1 | Imagen asignada |
| **Cupon** | 1 | Cupón activo verificado |
| **Pedido** | 1 | Pedido verificado en historial |

---

## 3. Lista de Importaciones / Acciones Pendientes para Aprobación

1. **Datos Ficticios de Demostración Universitaria (134 clientes / 198 pedidos):**
   * **Archivo disponible:** `importaciones/excel-20261117/demo-sanitizado.json`
   * **Simulación ejecutada:** `node backend/scripts/importar-demo-excel.js importaciones/excel-20261117/demo-sanitizado.json --simular --confirmar-datos-ficticios`
   * **Resultado de simulación:** 134 clientes, 134 direcciones, 140 favoritos, 2 cupones, 198 pedidos, 421 ítems válidos (cero escrituras).
   * **Estado:** **PENDIENTE DE APROBACIÓN DEL PROPIETARIO**. No se cargaron automáticamente a la base de datos para no alterar las cuentas reales antes de la indicación expresa del usuario.
   * **Comando para aplicar en entorno de demostración:**
     ```powershell
     docker compose exec -T backend node scripts/importar-demo-excel.js /tmp/tw-catalogo/demo-sanitizado.json --importar --confirmar-datos-ficticios
     ```

2. **Fotografías Reales por Producto:**
   * El catálogo actual cuenta con 54 productos en bolivianos que utilizan el marcador de producto oficial (`placeholder-producto.webp`).
   * A medida que se tomen fotografías reales autorizadas de los productos, se subirán ficha por ficha desde **Admin → Productos → Editar producto**.

---

## 4. Resolución de Hallazgos de Auditoría Independiente

| ID Hallazgo | Componente | Defecto Reportado en Auditoría | Corrección Aplicada | Resultado de Verificación |
| :---: | :--- | :--- | :--- | :--- |
| **AUD-01** | `frontend/admin/predicciones.html`<br>`frontend/css/predicciones.css` | Desbordamiento horizontal en 360 px y 390 px (ancho de documento medido en 513 px por `select#filtro-temporada-productos`). | Se aplicó `flex-wrap: wrap`, `max-width: 100%`, `min-width: 0` y `box-sizing: border-box` al contenedor flex y al selector. | **PASS** en Chromium: scrollWidth 360 px a 360 px, y 390 px a 390 px (`assert d['scroll'] <= d['client']+1`). |
| **AUD-02** | `frontend/admin/productos.html`<br>`frontend/css/admin.css`<br>`frontend/css/responsive-v2.css` | Desbordamiento horizontal en 768 px (ancho de documento medido en 980-1026 px por expansión de `.topbar-nav`). | Se eliminaron 5 líneas CSS huérfanas en `productos.html`. Se forzó `width: 100% !important; max-width: 100% !important; min-width: 0 !important; box-sizing: border-box !important;` en `.topbar-nav`. | **PASS** en Chromium: scrollWidth 768 px a 768 px (`rect.width: 736 px` interno con scroll horizontal suave sin desborde global). |
| **AUD-03** | `tests/browser/test_selectores.py`<br>`docs/testing/html-selectores-antes.json` | Pruebas fallaban por esperar `sobreNosotros` (en vez de `sobre-nosotros`) y 10 opciones de menú (en vez de 11 con Clientes y stock). | Se actualizó el snapshot y la prueba para admitir la transición validada a `sobre-nosotros`, y se incorporó 'Clientes y stock' a la verificación de uniformidad. | **PASS**: 3 de 3 pruebas aprobadas. Se confirmó que ningún JS de producción depende del ID anterior. |
| **AUD-04** | `tests/test_endurecimiento.py` | La prueba de fuentes locales esperaba exactamente 17 páginas HTML; el sistema actual cuenta con 18 (10 públicas y 8 admin). | Se actualizó el conteo esperado a 18 HTMLs, verificando que los 18 utilizan `/css/local-fonts.css` y tienen 0 referencias a Google Fonts. | **PASS**: 5 de 5 pruebas aprobadas. |
| **AUD-05** | `importaciones/excel-20261117/`<br>`tests/test_importacion_excel.py`<br>`scripts/preparar-fotos-catalogo.py` | Faltaba `fuentes-referencias-pdf.csv` para las pruebas de importación sin conexión. | Se crearon fixtures sintéticas autorizadas y libres de derechos (14 archivos WebP minimalistas y su catálogo mapeado). Se añadió manejo explícito de `FileNotFoundError`. | **PASS**: 6 de 6 pruebas de importación aprobadas. |
| **AUD-06** | `.github/workflows/ci.yml` | El workflow de integración continua había sido omitido del ZIP por la exclusión de carpetas ocultas (`.*`). | Se ajustó el empaquetador para incluir explícitamente `.github/workflows/ci.yml` preservando la exclusión de `.git`, `.pytest_cache`, etc. | **PASS**: Verificado con `zipfile.ZipFile`, archivo presente y validado. |
| **AUD-07** | `backend/prisma/seed.js` | Las 10 preguntas FAQ estaban en la base local pero no en el seed reproducible para bases de datos limpias. | Se incorporó al seed la inicialización idempotente de las 10 preguntas FAQ institucionales si la tabla `Pregunta` se encuentra vacía. | **PASS**: Sintaxis validada con `node --check`. |

---

## 5. Resumen Consolidado de Pruebas Automatizadas

Comando de ejecución global:
```powershell
py -3.13 -m pytest -v tests/browser/test_selectores.py tests/test_v3_visual.py tests/test_endurecimiento.py tests/test_importacion_excel.py tests/test_cierre_documentacion.py --disable-warnings
```

- **Pruebas ejecutadas:** 54
- **Aprobadas (PASSED):** 54 (100%)
- **Fallidas (FAILED):** 0
- **Tiempo de ejecución:** 11.19 s
- **Validación sintáctica JS:** 104 archivos analizados con `node --check` (0 errores)
- **Empaquetado final:** `D:\TUPPERWARE-YACUIBA-V3-ESTABILIZADO.zip` (401 entradas, `ZipFile.testzip() -> None`, 0 secretos expuestos).
