# CHECKLIST DE ESTABILIZACIÓN — TUPPERWARE YACUIBA V3

**Fecha de Ejecución:** 17 de Noviembre de 2026
**Ambiente de Prueba:** Local Docker (Windows 11 / WSL2 / Docker Engine 28.0.4)
**Evaluador:** Asistente de Desarrollo Antigravity
**Estado General:** LISTO PARA DEFENSA ACADÉMICA / PRE-VPS

---

## 1. Matriz de Pruebas y Criterios de Aceptación

| ID | Área / Componente | Criterio de Verificación | Estado | Evidencia y Observaciones |
| :--- | :--- | :--- | :---: | :--- |
| **INF-01** | Red y Puerto 8080 | Identificar unívocamente el proceso que escucha en 8080 y verificar que no colisione con proyectos ajenos. | **PASS** | `wslrelay.exe` vinculado al contenedor `tupperware-yacuiba-frontend-1`. Sin colisiones concurrentes. |
| **INF-02** | Base de Datos (5432) | PostgreSQL 16 saludable, autenticación de usuario funcional y persistencia en volumen `pgdata`. | **PASS** | Credenciales de `tupperware_local` sincronizadas; `ALTER USER` aplicado; volumen `tupperware-yacuiba_pgdata` íntegro. |
| **INF-03** | Preservación de Datos | No ejecutar `down -v` ni destruir datos existentes. | **PASS** | Volúmenes `pgdata`, `uploads` y `ml_models` intactos. Respaldo generado en `backups/tupperware-20261117T213227Z.dump`. |
| **NAV-01** | Consistencia Navegador | Opera normal e Incógnito deben recibir los mismos CSS/JS sin desincronización por caché. | **PASS** | `Cache-Control: no-cache, must-revalidate` en Nginx para CSS/JS; Service Worker actualizado a versión `v3.1` (Network-First). |
| **NAV-02** | Cabecera Unificada (8 Páginas) | Las 8 páginas admin deben mostrar exactamente 11 pills en orden idéntico, logo uniforme y menú de usuario funcional. | **PASS** | Verificadas las 8 páginas: `dashboard`, `productos`, `pedidos`, `cupones`, `reportes`, `logs`, `inteligencia`, `predicciones`. Todas con 11 enlaces idénticos. |
| **NAV-03** | Responsive en Header | Sin desbordamiento horizontal de página a 390px, 768px y 1440px; scroll horizontal interno en barra de pills. | **PASS** | `overflow-x: auto; flex-wrap: nowrap;` implementado en `.topbar-nav`. |
| **REP-01** | Exportación Reporte PDF | Descarga de PDF con autenticación Bearer token, devuelve código 200 y archivo PDF binario válido. | **PASS** | `GET /api/admin/reportes/ventas/exportar?formato=pdf` devuelve `application/pdf` de 1,808 bytes con token admin. 401 sin token. |
| **REP-02** | Exportación Reporte Excel | Descarga de Excel con autenticación Bearer token, devuelve código 200 y archivo XLSX binario válido. | **PASS** | `GET /api/admin/reportes/ventas/exportar?formato=excel` devuelve `application/vnd.openxmlformats-officedocument.spreadsheetml.sheet` (6,916 bytes). |
| **CUP-01** | Panel de Cupones | Consulta autenticada de cupones, mensaje amigable ante estado vacío ("No hay cupones creados todavía"). | **PASS** | `checkAuth()` añadido. Manejo de array vacío sin generar alertas rotas. |
| **CUP-02** | Notificación Toast | No debe aparecer una notificación roja gigante tapando la interfaz. | **PASS** | `.admin-notification` acotada a `max-width: 380px` en `frontend/css/admin.css` y `cupones.html`. |
| **CUP-03** | Ciclo de Vida de Cupón | Creación y eliminación de cupones mediante API REST autenticada. | **PASS** | Cupón de prueba creado exitosamente (`DESC10`) y eliminado tras la validación sin dejar residuos. |
| **SOB-01** | Sección Sobre Nosotros | Al hacer click en la pill "Sobre Nosotros", el contenido institucional y la foto deben renderizarse sin pantallas blancas. | **PASS** | Corregido ID `<section id="sobre-nosotros">` y navegación por hash. Texto de 429 caracteres y fotografía oficial visualizados. |
| **SOB-02** | Persistencia de Imagen Dueña | La foto oficial de la propietaria en `/uploads/sobre-nosotros/` no debe sobreescribirse ni perderse. | **PASS** | Archivo `duena-50334e33091fe476.jpeg` intacto en el volumen `uploads`. |
| **FAQ-01** | Preguntas Frecuentes | Catálogo de preguntas frecuentes institucionales disponible y ordenado. | **PASS** | 10 preguntas frecuentes insertadas en PostgreSQL (`Pregunta`). `GET /api/faqs` responde array de 10 elementos ordenados. |
| **PRD-01** | Catálogo de Productos | Consulta de categorías y productos en el panel administrativo. | **PASS** | 7 categorías registradas, 54 productos en base de datos. Sin inconsistencias de llaves foráneas. |
| **PRE-01** | Reorganización Predicciones | Lectura orientada al negocio (productos por temporada, stock, sugerencias de reposición, proyección y métricas al final). | **PASS** | Rediseñado `frontend/admin/predicciones.html`. Tarjetas de temporada y sugerencias priorizadas arriba; ficha técnica abajo. |
| **PRE-02** | Avisos de ML | Reducción de banners redundantes a advertencias discretas y veraces sobre datos sintéticos/orientativos. | **PASS** | Banner unificado y discreto con opción expandible para el jurado evaluador. |
| **AUD-01** | Seguridad en Auditoría | Registro de eventos sin filtración de contraseñas ni tokens en `/api/admin/logs`. | **PASS** | Logs de auditoría consultables por admin; respuestas sanitizadas. |
| **DAT-01** | Integridad de Clientes | Mantener los 2 clientes reales de la base y no sobrescribir con clientes académicos sin autorización expresa. | **PASS** | Se ejecutó simulación de importación con 0 escrituras. Base de datos comercial preservada intacta. |

---

## 2. Pruebas Automatizadas con Chromium y Pytest (Auditoría V3.2)

| Suite de Prueba | Archivo de Prueba | Casos Evaluados | Estado | Observaciones Técnicas |
| :--- | :--- | :---: | :---: | :--- |
| **Selectores DOM** | `tests/browser/test_selectores.py` | 3 | **PASS** | `test_ids_preservados`, `test_data_preservados`, `test_menu_admin_uniforme` (11 pills idénticas en 8 páginas admin). |
| **Layout Visual Playwright** | `tests/test_v3_visual.py` | 37 | **PASS** | 7 páginas evaluadas a 360, 390, 768, 1024 y 1440 px en Chromium real. 0 desbordamientos horizontales (`scrollWidth <= clientWidth + 1`). |
| **Endurecimiento y Seguridad** | `tests/test_endurecimiento.py` | 5 | **PASS** | CSP, fuentes locales en 18 HTMLs (0 llamadas externas a Google Fonts), plantilla ficticia, bloqueo de CORS y X-Powered-By. |
| **Importación de Catálogo** | `tests/test_importacion_excel.py` | 6 | **PASS** | 54 productos Bs borradores, demo sanitizado (134 clientes sin password), 14 referencias PDF aisladas, simulación sin escrituras, rechazo de path traversal. |
| **Cierre Documental** | `tests/test_cierre_documentacion.py` | 3 | **PASS** | Guía de 10 pasos en PowerShell/Bash, etiquetas ML con fallback para defensa universitaria, verificación de digest de `package-lock.json`. |

---

## 3. Resumen Global Consolidado

- **Pruebas de Integración y Funcionales (Manuales / Docker):** 19 / 19 PASS (100%)
- **Pruebas Automatizadas con Chromium / Pytest:** 54 / 54 PASS (100%)
- **Validación de Sintaxis JavaScript (`node --check`):** 104 / 104 archivos analizados (0 errores)
- **Workflow de GitHub Actions:** Restaurado y validado en `.github/workflows/ci.yml`
- **Integridad del Paquete ZIP:** `ZipFile.testzip() -> None` (401 archivos, 0 fallos de extracción)
- **Veredicto:** Aprobado para defensa académica y paquete estabilizado listo.
