# Reportes de ventas

## Criterio de venta

Para las métricas del dashboard, solo se consideran pedidos con estado `ENTREGADO` como ventas cerradas. Los pedidos en estado `NUEVO`, `EN_PROCESO`, `ENVIADO` no forman parte del cálculo porque todavía no están concretados. Los pedidos `CANCELADO` también quedan fuera del total para evitar distorsionar el negocio real.

Esto mantiene la métrica alineada con ventas efectivamente cobradas/entregadas y evita “ventas fantasma” durante la preparación o cancelación.

## Endpoint

- GET /api/admin/reportes/ventas
- GET /api/admin/reportes/ventas/exportar?formato=pdf
- GET /api/admin/reportes/ventas/exportar?formato=excel
- Requieren autenticación admin.
- Query params opcionales:
  - `desde`: fecha ISO mínima
  - `hasta`: fecha ISO máxima
  - `categoriaId`: filtro por categoría
  - `formato`: `pdf` o `excel` para la exportación

### Respuesta

```json
{
  "ventasTotales": 1850,
  "cantidadPedidos": 9,
  "ticketPromedio": 205.56,
  "topProductos": [
    { "id": 3, "nombre": "Set de ollas", "unidades": 12 }
  ],
  "pedidosPorMes": [
    { "mes": "2026-08", "pedidos": 4 }
  ],
  "filtros": {
    "desde": null,
    "hasta": null,
    "categoriaId": null
  }
}
```

## Implementación

La API usa un mismo flujo de cálculo para el dashboard y la exportación, con filtros compartidos para `desde`, `hasta` y `categoriaId`. Para los archivos se generan:

- un resumen con ventas totales, cantidad de pedidos y ticket promedio
- la tabla de top productos
- el detalle de pedidos entregados del período consultado

La generación de PDF y Excel utiliza librerías livianas (`pdfkit` y `exceljs`) para mantener el proceso simple y veloz sin dependencias pesadas.

## Frontend

El panel admin en `/public/admin/reportes.html` muestra:

- resumen con ventas totales, cantidad de pedidos y ticket promedio
- gráfico simple de barras por mes
- tabla de top productos
- filtros por rango y categoría
- botones para exportar el reporte en PDF o Excel con los filtros aplicados

El gráfico y la UI siguen siendo vanillas JS para no añadir peso ni dependencias innecesarias.
