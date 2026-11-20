# REPORTE — TupperWare Yacuiba v3, conservación y mejoras

Fecha: 17 de noviembre de 2026.

## Resumen

Comparación del ZIP antiguo con la versión integrada de 2026-11-17. Se conserva la presentación de **Sobre Nosotros** y se dispone de foto y texto originales como fallback. Los 54 productos recibidos se clasifican en siete categorías no vacías, con precio en Bs y sin imagen de producto. La app admite subida posterior de fotos individuales persistentes. Se amplía el análisis de demanda por producto/temporada y las herramientas de gestión e ingeniería.

## Modificaciones

- `frontend/sobrenosotros.html`, `frontend/images/duena-original.jpeg`, `backend/seed-images/sobre-nosotros/` y `backend/scripts/restaurar-duena.js`: formato y contenido de la dueña conservados, restauración manual no destructiva.
- `importaciones/catalogo-reorganizado/`: CSV de 54 productos, 7 categorías, imagen en blanco, Bs.
- `backend/src/modules/productos/`, `frontend/admin/productos.html`: fichas sin fotos, subida y retirada individual con volumen persistente; script de retiro masivo manual con confirmación.
- `backend/scripts/importar-catalogo-lib.js`: mover de categoría sin crear una copia cuando el nombre es único; proteger los nombres ambiguos.
- `backend/src/modules/pedidos/`: actualización condicional y transacciones para inventario; corrección del reembolso de stock al cancelar desde el panel.
- `backend/src/modules/inteligencia/`, `frontend/admin/inteligencia.html`, `frontend/js/inteligencia.js`: RFM, alertas y recomendaciones justificadas.
- `ml-service/app/productos_temporada.py`, `frontend/js/temporadas-productos.js` y panel de predicciones: unidades por temporada y referencias de stock; sin confundir ventas sintéticas y reales.
- `ml-service/app/monitoring.py`, endpoint ML y panel: error de pronóstico frente al histórico posterior.
- `frontend/sw.js`, `frontend/manifest.webmanifest`: PWA para catálogo público.
- `.github/workflows/ci.yml`, `docs/api/openapi.yaml`: CI y descripción API (CI aún sin ejecución en GitHub).
- `frontend/admin/pedidos.html`: enlace de aviso WhatsApp preparado para envío manual.
- `docs/GUIA-CATALOGO-Y-FOTOS.md`: importación, restauración, fotos, datos y pruebas.

## Pruebas ejecutadas localmente

| Comando / verificación | Resultado |
|---|---|
| `node --test backend/tests/importar-catalogo.node.test.js` | 6 aprobadas, incluida reclasificación sin duplicar |
| `node --test backend/tests/stock-servicio.node.test.js` | 3 aprobadas; doble compra, precio de servidor, cancelación desde admin |
| `NODE_PATH=<dependencias históricas> NODE_ENV=test node --test ...` (selección de pruebas Node) | 23 aprobadas, 0 fallos |
| `PYTHONPATH=ml-service DATA_DIR=<processed> MODEL_DIR=<tmp> python -m pytest -q ml-service/tests tests/test_v3_visual.py` | 65 aprobadas, 0 fallos; 35 vistas principales + scripts de panel con API simulada |
| Compilación sintáctica de scripts inline de `frontend/*.html` | 22 scripts sin errores |
| Conteo CSV de categorías | 54 productos, 7 categorías, 0 fotos, todos con stock positivo |
| Inspección del ZIP y extracción limpia | Se documenta en la entrega final tras ejecutar |

Los scripts Node se ejecutaron con dependencias recuperadas en una carpeta **externa** del ZIP; no se ha reproducido `npm ci` en este entorno. Las pruebas visuales usan HTML/CSS real y Chromium en memoria, con respuestas simuladas, no navegación HTTP de la app con PostgreSQL.

## No ejecutado ni certificado

- Docker Compose, `npm ci` limpio, migración Prisma en PostgreSQL real, subida de imagen al volumen real, doble compra simultánea contra PostgreSQL real, persistencia tras reiniciar Docker, restauración real del registro SobreNosotros, pipeline GitHub Actions y CI remoto.
- Pruebas integrales del backend con Jest/Prisma real (requieren servidor dedicado `tupperware_test_*`); pruebas Jest locales con dependencias históricas incompatibles no se consideran aprobadas.
- Verificación de UX completa en dispositivo físico, accesibilidad universal o publicaciones en HTTPS; los tests con API simulada son una regresión parcial.

## Datos y privacidad

Los 134 usuarios y 198 pedidos recibidos en el Excel pertenecen a un dataset **ficticio** según su hoja Resumen. Se conservaron los datos saneados para una **base de demostración aislada**; no se cargaron en producción ni se incluyeron contraseñas legibles. Tampoco se incluyó la base antigua ni el PDF comercial original. El sitio solo se configura en Bs; no se utilizó conversión ARS no verificada.

## Mejoras propuestas pero no implementadas

Pago QR y comprobantes, cálculo de envío por zona, 2FA, recuperación de contraseña, CSP de bloqueo, trabajos Redis, observabilidad con métricas persistentes: requieren elección de proveedor, reglas de cobro/seguridad, infraestructura y pruebas adicionales. No se han implementado ni marcado como aprobadas. El usuario pidió excluir el documento académico: no se creó.

## Riesgos residuales

Confirmar disponibilidad y precio vigente en Bs antes de publicar 54 fichas; respaldar base y uploads; evitar retirar fotos después de subir las nuevas; verificar crédito/licencia de imágenes propias; probar bloqueos de fila y cambios de estado en PostgreSQL real. No usar datos sintéticos para afirmar ventas históricas del negocio.
