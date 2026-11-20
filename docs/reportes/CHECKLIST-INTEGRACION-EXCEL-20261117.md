# Checklist — Datos e imágenes del propietario

| Elemento | Estado | Evidencia |
|---|---|---|
| 54 artículos exportados en Bs, cuatro categorías | PASS | Prueba Node + prueba Python, CSV generado |
| Precios de venta confirmados por propietario | **PENDIENTE** | Fuente Excel dice datos ficticios y estimación de conversión |
| 54 fichas en BORRADOR, sin publicar datos no confirmados | PASS | Validación CSV |
| 134 clientes ficticios anonimizados, ningún password original | PASS | Fixture y pruebas |
| 198 pedidos, 421 ítems, 134 direcciones, 140 favoritos coherentes | PASS | `validar()` y mutaciones negativas |
| Importador demo bloquea producción o base con nombre no demo | PASS | Test Node |
| Doble importación sin duplicados | PASS **solo simulado** | Test de Prisma simulado |
| Importación demo probada con PostgreSQL real | **NO EJECUTADO** | No hay PostgreSQL/Docker aquí |
| Importación de catálogo a PostgreSQL real | **NO EJECUTADO** | No hay DB ni precios autorizados |
| 14 recortes PDF WebP identificados y sin auto-publicación | PASS | Manifest y 6 pruebas Python |
| Derechos y contenido de recortes aprobados comercialmente | **PENDIENTE** | Necesita revisión del propietario |
| Fotos propias para los 40 productos restantes | **PENDIENTE** | No suministradas |
| Precios en ARS | **NO IMPLEMENTADO** | Requiere cotización y confirmación |
| Pruebas de regresión de imagen, SQLite y ML | PASS | 35 + 10 subpruebas |
| Sintaxis JS y Bash | PASS | `node --check`, `bash -n` |
| Login, catálogo, admin, pedidos, imágenes en Docker del propietario | **NO EJECUTADO** | Manual en entorno real |
| Sin XLSX/PDF originales ni secretos en ZIP | PASS | Verificación de contenidos del ZIP |
