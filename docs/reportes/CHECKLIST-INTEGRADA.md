> **Actualización más reciente:** ver `REPORTE-ENDURECIMIENTO-FINAL.md` y `CHECKLIST-ENDURECIMIENTO-FINAL.md`. Este archivo conserva las observaciones de la entrega anterior y no refleja por sí solo los cambios posteriores.

# Checklist final — TupperWare Yacuiba v2 (14/11/2026)

## Integración y backend

- [x] Separación ADMIN/CLIENTE y secretos distintos (heredado de A.2).
- [x] Usuario no existente recibe comparación bcrypt con hash dummy (probado en Node).
- [x] Limitador cuenta únicamente fallos y se reinicia tras éxito (probado en Node).
- [x] Backend proxy `/api/admin/predicciones` exige ADMIN, valida parámetros y devuelve 503 sin ML (probado con mock).
- [ ] `npm ci` backend desde lock corregido: **no verificado** (lock corregido no adjunto; cache falta `is-arrayish`).
- [ ] Login y migración PostgreSQL real: **no verificados en Docker**.

## Etapa 4

- [x] 16 HTML heredados + página nueva incluyen estilos responsive.
- [x] Los siete menús admin tienen el mismo orden de 10 destinos.
- [x] ID, `data-*` estáticos del HTML original conservados (pytest).
- [x] Header móvil probado con `header.js` real sin crear `mobile-nav.js`.
- [x] 85 combinaciones 360/390/768/1024/1440 sin scroll horizontal, inputs pequeños, objetivos táctiles pequeños ni errores de consola bajo red/API simuladas.
- [x] Capturas antes/después disponibles (inicio y dashboard; otras «después»).
- [ ] AA contraste en todos los textos: **falló** la auditoría calculada (105 hallazgos, otros 240 indeterminados).
- [ ] Fonts por npm (`@fontsource`) y Chart.js: instalación **no ejecutada con éxito**.
- [ ] Navegación real con datos backend y dispositivo físico: **pendiente**.

## Etapa 5

- [x] FastAPI `/health`, `/predict`, `/train` con token de entrenamiento; pytest 6/6.
- [x] Validación rolling origin, métricas MAE/RMSE/sMAPE, comparación con baseline; sin fuga en test.
- [x] CSV sintético por defecto; no hay carga a BD real.
- [x] Modelo/forecast/metadatos persistidos en directorio de volumen.
- [x] Proxy Express JWT, timeout y 503; test Node.
- [x] Panel responsive con histórico, banda, temporadas, métricas, fecha, botón y aviso sintético; prueba Playwright 5 anchos.
- [x] Compose YAML analizable: 4 servicios, volumen `ml_models`, CSV :ro, ML no publicado.
- [ ] `docker compose config --quiet`, `up --build`, healthcheck y pytest en contenedor: **no ejecutados** (Docker ausente).
- [ ] `DATA_SOURCE=db`: opcional, documentado, no implementado.

## Entrega

- [x] README, guía de estilo, VERSION-INTEGRADA, REPORTE y PENDIENTES actualizados.
- [x] ZIP filtrado sin `.env`, bases, `.bak`, `.dump`, `node_modules`, caches ni imágenes QA.
- [ ] Aprobación final en equipo del propietario: pendiente.
