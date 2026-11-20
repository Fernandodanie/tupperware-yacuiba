# Diccionario de datos · 100 % sintéticos

Todos los nombres de productos, categorías, precios, clientes, pedidos, cantidades, zonas y canales de este conjunto **son ficticios**. No se importan registros personales ni nombres del respaldo QA. Importes en **Bs**, con dos decimales. Los porcentajes opcionales de `Cupon` se usan únicamente como valores de calibración, no como códigos ni compras reales.

## `clientes.csv` · cliente registrado sintético

| Columna | Tipo | Valores / regla |
|---|---|---|
| `cliente_id` | Entero | Único, **≥100001** |
| `fecha_registro` | Fecha ISO | `YYYY-MM-DD`, dentro de la ventana 2023-11-01 a 2026-10-31 |
| `zona` | Texto | Centro, Zona Norte, Zona Sur, Zona Este, Zona Oeste, Otra y **Sin especificar** (valor permitido tras imputación) |
| `canal_captacion` | Enum | `whatsapp`, `recomendacion`, `redes`, `presencial` |
| `rango_edad` | Texto | `18-24`, `25-34`, `35-44`, `45-54`, `55+` (inventado, no medido) |

## `productos.csv` · 36 productos sintéticos

| Columna | Tipo | Valores / regla |
|---|---|---|
| `producto_id` | Entero | Único, **≥100001** |
| `nombre` | Texto | 36 nombres ficticios distintos definidos explícitamente en `metadatos/catalogo_base.csv` |
| `categoria` | Enum | **conservacion, cocina, loncheras, botellas, servir** |
| `precio_bs` | Decimal 2 | Precio sintético de lista a octubre de 2026, positivo, asignado **explícitamente por producto** |

## `ventas.csv` · una línea por pedido sintético

| Columna | Tipo | Valores / regla |
|---|---|---|
| `venta_id` | Entero | Único y ≥100001; puede haber saltos por líneas excluidas |
| `pedido_id` | Entero | ≥100001, identifica pedido con cliente, fecha, canal y descuento uniformes |
| `fecha` | Fecha ISO | `YYYY-MM-DD`, dentro de ventana y no anterior a `fecha_registro` |
| `cliente_id` | Entero | FK a `clientes.csv` |
| `producto_id` | Entero | FK a `productos.csv` |
| `cantidad` | Entero | 1 a 4 en procesados; valores fuera del rango se excluyen |
| `precio_unitario_bs` | Decimal 2 | Precio histórico sintético, con incremento esperado de 0,4 % mensual |
| `descuento_pct` | Decimal | 0 a 100, **mismo valor para todas las líneas del pedido** |
| `total_linea_bs` | Decimal 2 | `cantidad × precio_unitario_bs × (1 − descuento_pct/100)` con redondeo |
| `canal_venta` | Enum | `whatsapp`, `presencial`, `web` (web solo desde **2026-06-07**) |
| `temporada` | Enum | `normal`, `regreso_a_clases`, `dia_del_padre`, `dia_de_la_madre`, `navidad`, según calendario mensual |

## Archivos derivados

**`serie_mensual.csv`**: `periodo` (`YYYY-MM`), `ventas_bs` (Bs), `pedidos` (únicos), `lineas`, `unidades`, `clientes_activos` (únicos), `ticket_promedio_bs` (Bs), `temporada`. **36 filas**.

**`serie_mensual_categoria.csv`**: `periodo`, `categoria`, `ventas_bs`, `unidades`. **180 filas** (36 × 5); no admite categorías de QA.

## Metadatos y defectos

- **`metadatos/catalogo_base.csv`**: columnas `producto_id`, `nombre`, `categoria`, `precio_bs`, `origen`. **Las 36 filas indican `sintetico`**. Ni los productos ni los precios constituyen inventario o tarifa del negocio.
- **`metadatos/descuentos_base.txt`**: porcentajes de descuento permitidos; puede omitirse la extracción del respaldo y usar los parámetros de respaldo del YAML. Nunca contiene códigos de cupón.
- **`metadatos/calendario_temporadas.csv`**: mes entero de 1 a 12 → etiqueta estacional oficial del contrato 7.2.
- **`raw/_manifiesto_defectos.json`**: lista sintética `defecto_id`, `tipo`, `archivo`, `registro_id`, `campo`, `valor_original`, `valor_alterado`. **Solo las pruebas lo leen**; contiene información original artificial para verificar la precisión de la detección.
- **`reports/log-limpieza.csv`**: `evento_id`, `tipo`, `archivo`, `registro_id`, `campo`, `antes`, `despues`, `accion`. `evento_id` se asigna **al detectar el error**, no se copia del manifiesto. Los atípicos usan `despues=EXCLUIDA`.
- **Resúmenes JSON**: solo agregados del generador, la limpieza y el EDA.

La limpieza no restaura cantidades ni precios usando el manifiesto: **excluye las ocho líneas atípicas inyectadas**, registra el motivo y valida nuevamente contratos, claves y series. No hay inferencias sobre ventas reales.
