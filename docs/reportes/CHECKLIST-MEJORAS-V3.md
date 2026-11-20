# CHECKLIST — Integración catálogo, dueña y mejoras (2026-11-17)

## Ejecutado localmente

- [x] Recuperación de texto e imagen de la dueña desde el proyecto anterior, sin alterar la base original.
- [x] Imagen/HTML de respaldo y restauración opcional no destructiva.
- [x] Catálogo 54 productos / 7 categorías no vacías; precios Bs; sin imágenes.
- [x] Importación idempotente sin duplicar producto cuando su categoría cambia y el nombre es único.
- [x] Producto sin foto y ruta individual de imagen autenticada; scripts comprobados con mocks.
- [x] Stock con actualización condicional en transacción y cancelación de admin restaurando unidades.
- [x] ML por unidades de producto y temporada, diferenciación sintético / real, umbral historial.
- [x] RFM, stock bajo, productos relacionados, manual WhatsApp, PWA, CI/OpenAPI añadidos.
- [x] Pruebas Node/Python/Playwright con simulación de backend, sintaxis JS inline.

## NO EJECUTADO

- [ ] `npm ci` desde red y pruebas Jest completas con PostgreSQL dedicado.
- [ ] Docker/Prisma real, cargas de CSV en la base del propietario, fotos individuales en volumen, restauración real de dueña.
- [ ] Dos pedidos HTTP concurrentes contra PostgreSQL real y verificación de rollbacks.
- [ ] GitHub Actions en servidor remoto, instalación PWA y pruebas con red real / teléfono físico.
- [ ] Pago QR, tarifas por zona, Redis, 2FA, recuperación de contraseñas y CSP de bloqueo.

La aprobación local **no certifica** el despliegue. No se creó el documento académico.
