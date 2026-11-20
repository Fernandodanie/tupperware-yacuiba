# Pendientes y mejoras — TupperWare Yacuiba

## Confirmación comercial del propietario

1. Aprobar precios y stock en Bs de los 54 artículos; el archivo reagrupado queda con estado ACTIVO **solo como preparación**, no como aprobación comercial.
2. Importar y verificar el catálogo en una copia de PostgreSQL respaldada. Si existen fichas antiguas, verificar que se conservan ID, favoritos e ítems de pedido.
3. Retirar referencias fotográficas anteriores **una sola vez antes de comenzar a subir fotos**; conservar los archivos previos y backup; no tocar banners ni retrato de la dueña.
4. Subir fotos propias individuales y verificar persistencia tras reinicio Docker; respaldar el volumen uploads periódicamente.
5. Si se necesita ARS, determinar origen del tipo de cambio y política de actualización antes de mostrar equivalencias.
6. Mantener la muestra de 134 clientes como **dataset de demostración separado**; no atribuir esos pedidos al comercio real ni mezclarlos con su PostgreSQL de producción.

## Funciones incluidas, pruebas pendientes

- Repo: CI GitHub Actions, OpenAPI, RFM, recomendaciones con evidencia, stock concurrente, historial/monitor ML, PWA público, WhatsApp manual, 7 categorías.
- Ejecutar pruebas realistas con PostgreSQL y Docker, desde instalación limpia, incluyendo pedidos concurrentes, cancelación, imágenes, actualización, copia/restauración.
- Validar el selector de categorías, móvil y accesibilidad con un teléfono físico y las fotos nuevas.
- Confirmar que cada guardia de administrador y cada endpoint nuevo rechaza sesiones de cliente y que el diseño no muestra información personal a visitantes.

## Funciones deliberadamente no incluidas

- **Pago por QR/transferencia con comprobante:** faltan métodos y política de validación de pagos definida por la dueña.
- **Costo de envío por zona:** faltan zonas válidas y tarifas, no inventar importes.
- **Redis/cola y reentrenamiento automático:** dependen del despliegue y del plan de operaciones.
- **Recuperación de contraseñas y 2FA:** faltan canal verificado de recuperación y método de enrolamiento seguro del administrador.
- **CSP en modo bloqueo:** aún hay JS inline; activar sin migrar lo rompería.
- **Monitoreo centralizado con panel de métricas:** la auditoría y las métricas ML existen, pero no hay observabilidad distribuida certificada.
- **Documento académico:** excluido expresamente por el propietario.
