# Diagnóstico de Arranque y Estabilización — TupperWare Yacuiba V3

**Fecha de diagnóstico:** 17 de noviembre de 2026
**Entorno analizado:** Windows 10/11 · Docker Desktop · PowerShell
**Instancia:** `D:\tupperware-yacuiba` · Proyecto Compose: `tupperware-yacuiba`

---

## 1. Identificación del Propietario del Puerto 8080 y Servicios Docker

Se realizó el rastreo exhaustivo de procesos locales y puertos mediante `Get-NetTCPConnection` y `Get-CimInstance Win32_Process`:

| Puerto | Dirección Local | PID | Proceso Asociado | Servicio Destino |
| :---: | :---: | :---: | :--- | :--- |
| **8080** | `0.0.0.0:8080` / `[::]:8080` | 15016 / 16636 | `wslrelay.exe` / `com.docker.backend.exe` | Contenedor Nginx: `tupperware-yacuiba-frontend-1` |
| **5432** | `127.0.0.1:5432` | 16636 | `com.docker.backend.exe` | Contenedor PostgreSQL: `tupperware-yacuiba-db-1` |

### Estado de los 4 Contenedores Docker del Proyecto

```text
NAME                              IMAGE                           SERVICE      STATUS
tupperware-yacuiba-backend-1      tupperware-yacuiba-backend      backend      Up (healthy)
tupperware-yacuiba-db-1           postgres:16.6-bookworm          db           Up (healthy)
tupperware-yacuiba-frontend-1     tupperware-yacuiba-frontend     frontend     Up (healthy) [puerto 8080]
tupperware-yacuiba-ml-service-1   tupperware-yacuiba-ml-service   ml-service   Up (healthy)
```

**Conclusión:** No existe actualmente ningún proceso o proyecto ajeno ocupando el puerto 8080 ni el 5432. El puerto 8080 pertenece con certeza exclusiva a la instancia de Nginx del proyecto `tupperware-yacuiba`.

---

## 2. Causa de la Discordancia entre Opera Normal y Modo Privado / Incógnito

El usuario reportó que la navegación en modo normal y en modo privado mostraba versiones o estados incongruentes. La investigación técnica arrojó dos factores determinantes:

1. **Service Worker (`frontend/sw.js`) con estrategia Cache-First:**
   El Service Worker registrado (`tupperware-public-v3`) intercepta peticiones a `/css/`, `/js/`, e `/images/` sirviéndolas con `caches.match(req)` prioritario sobre la red. En Opera normal, si se visitó una versión anterior, el Service Worker mantiene los assets cacheados sin consultar al servidor Nginx. En Modo Privado / Incógnito, los Service Workers y el Cache Storage están inhabilitados o aislados por política de seguridad del navegador, cargando siempre directamente desde Nginx.
2. **Directiva de Expiración en Nginx (`frontend/nginx.conf`):**
   Nginx tenía configurada la directiva `expires 7d;` para extensiones `.css` y `.js`. Esto provocaba que cualquier cambio en las hojas de estilo o scripts no se actualizara en ventanas normales durante 7 días a menos que se forzara una recarga dura (`Ctrl+F5`).
3. **Persistencia de Sesión e Inexistencia de Guard en Páginas Admin:**
   En Opera normal, la persistencia de claves residuales en `localStorage` (como tokens de cliente o tokens admin expirados) causaba fallos 401 en llamadas API que no ocurrían en una ventana privada limpia.

---

## 3. Diagnóstico de Defectos Funcionales y Visuales (Fase 1)

### P0. Inconsistencia en Cabecera y Navegación de las 8 Páginas Admin
* **Páginas afectadas:** `dashboard.html`, `productos.html`, `pedidos.html`, `cupones.html`, `reportes.html`, `logs.html`, `predicciones.html`, `inteligencia.html`.
* **Causa técnica:** Colisión de reglas CSS entre `admin.css`, `responsive-v2.css` y bloques `<style>` locales en cada HTML. En `dashboard.html` se aplicaba `flex-wrap: wrap` dividiendo las pills en dos filas; mientras que en `pedidos.html`, `logs.html` y `predicciones.html` se forzaba una fila única sin scroll interno adecuado, cortando pills como "Clientes y stock". Además, el bloque de usuario cambiaba entre páginas (algunas con menú desplegable completo, otras con botón simple "Salir", y otras con solo un avatar).

### P0. Error de Permisos en Exportación PDF y Excel (`reportes.html`)
* **Archivo:** `frontend/admin/reportes.html`
* **Causa técnica:** La función `downloadExport(formato)` creaba dinámicamente un enlace `<a>` con `href="/api/admin/reportes/ventas/exportar?..."` y ejecutaba `.click()`. Esta navegación del navegador no envía la cabecera `Authorization: Bearer <token>`, por lo que el middleware backend `verifyToken` rechazaba la descarga con HTTP 401 Unauthorized.

### P0. Notificación Roja Gigante en Cupones (`cupones.html`)
* **Archivo:** `frontend/admin/cupones.html`
* **Causa técnica:** La página no ejecutaba verificación de autenticación (`checkAuth()`). Si un usuario ingresaba con sesión caducada o sin token, `GET /api/cupones` fallaba con 401 y lanzaba la notificación de error. A su vez, una colisión de selectores `.admin-notification` entre `admin.css` (con directivas fijas y full-width en responsive) y los estilos inline de `cupones.html` expandía visualmente el mensaje bloqueando la pantalla.

### P0. Vista en Blanco en "Sobre Nosotros" (`dashboard.html`)
* **Archivo:** `frontend/admin/dashboard.html`
* **Causa técnica:** Discordancia de nombres. El botón de navegación en la cabecera tiene `data-section="sobre-nosotros"`, pero la sección HTML correspondiente tenía `id="sobreNosotros"`. Al hacer clic, `document.getElementById("sobre-nosotros")` retornaba `null`, provocando una excepción de JavaScript no capturada (`TypeError: Cannot read properties of null`), que detenía la ejecución, impedía cargar los datos y dejaba la pantalla completamente vacía. Asimismo, la página no interpretaba `window.location.hash` al ingresar desde enlaces externos como `dashboard.html#sobre-nosotros`.

### P1. Preguntas Frecuentes (FAQ)
* **Estado:** La tabla `Pregunta` en PostgreSQL se encuentra vacía (0 registros). Se requiere una propuesta de preguntas iniciales listas para aprobación y visualización tanto en el panel como en la tienda pública.

### P1. Presentación de Predicciones y Temporadas (`predicciones.html`)
* **Archivo:** `frontend/admin/predicciones.html`
* **Causa técnica:** La sección con mayor valor comercial ("¿Qué productos se solicitan en cada temporada?" y sugerencias de reposición de inventario) se encontraba relegada al final de la página, por debajo de gráficos técnicos, bandas de incertidumbre matemáticas y fórmulas de error (MAE, sMAPE), dificultando la comprensión del administrador no técnico.

### P1. Estado de Clientes y Pedidos en Base de Datos
* **Conteos actuales en PostgreSQL:** 2 usuarios (1 Administrador, 1 Cliente de prueba), 54 productos, 9 categorías, 6 banners.
* **Diagnóstico:** Los 134 clientes y 198 pedidos ficticios del archivo `demo-sanitizado.json` no fueron cargados a esta base de datos real para salvaguardar la integridad de la base de datos comercial, tal como indican las reglas de seguridad. Se documenta la simulación y el comando exacto para ejecución voluntaria.

---

## 4. Plan de Acción de Estabilización

1. **Ajuste de Cabeceras HTTP:** Configurar en Nginx `Cache-Control: no-cache, no-store, must-revalidate` para `.css` y `.js` durante desarrollo/evaluación, y versionar el Service Worker.
2. **Unificación de Navegación Admin:** Implementar el mismo patrón de cabecera en las 8 páginas: contenedor con scroll horizontal fluido sin romper la página, logo institucional uniforme y menú de usuario/logout estandarizado.
3. **Corrección de Exportación de Reportes:** Reemplazar el enlace `<a>` por descarga autenticada con `fetch()` y `window.URL.createObjectURL(blob)`.
4. **Protección y Ajuste de Cupones:** Agregar `checkAuth()` en `cupones.html`, mensaje discreto de estado vacío y normalizar estilos de notificación.
5. **Corrección de Sobre Nosotros:** Igualar selectores a `sobre-nosotros`, soportar `window.location.hash` y garantizar la vista previa de edición sin afectar el archivo persistente en `uploads`.
6. **Reorganización de Predicciones:** Priorizar el módulo de demanda por temporada e inventario al inicio, presentando avisos claros y explicaciones desplegables.
7. **Población Controlada de FAQs:** Insertar preguntas modelo aprobadas en la tabla `Pregunta`.
