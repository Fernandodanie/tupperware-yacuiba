const prisma = require('../../config/database')

const inMemoryReportState = (() => {
  try {
    if (process.env.NODE_ENV === 'test') {
      return require('../pedidos/pedidos.service').__testState || null
    }
  } catch (error) {
    return null
  }
  return null
})()

function parseDateValue(value, fieldName) {
  if (!value) return null

  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [year, month, day] = value.split('-').map(Number)
    const date = new Date(year, month - 1, day)
    return date
  }

  const date = new Date(value)
  if (Number.isNaN(date.getTime())) {
    throw new Error(`${fieldName} inválida`)
  }
  return date
}

function normalizeFilters({ desde, hasta, categoriaId } = {}) {
  const parsedDesde = desde ? parseDateValue(desde, 'desde') : null
  const parsedHasta = hasta ? parseDateValue(hasta, 'hasta') : null

  if (parsedDesde) {
    parsedDesde.setHours(0, 0, 0, 0)
  }

  if (parsedHasta) {
    parsedHasta.setHours(23, 59, 59, 999)
  }

  let parsedCategoriaId = null
  if (categoriaId !== undefined && categoriaId !== null && categoriaId !== '') {
    parsedCategoriaId = Number.parseInt(categoriaId, 10)
    if (Number.isNaN(parsedCategoriaId) || parsedCategoriaId <= 0) {
      throw new Error('categoriaId inválida')
    }
  }

  return {
    desde: parsedDesde,
    hasta: parsedHasta,
    categoriaId: parsedCategoriaId,
    filtros: {
      desde: desde || null,
      hasta: hasta || null,
      categoriaId: parsedCategoriaId
    }
  }
}

function buildOrderWhere({ desde, hasta, categoriaId } = {}) {
  const where = { estado: 'ENTREGADO' }

  if (desde || hasta) {
    where.creadoEn = {}
    if (desde) {
      where.creadoEn.gte = desde
    }
    if (hasta) {
      where.creadoEn.lte = hasta
    }
  }

  if (categoriaId !== undefined && categoriaId !== null && categoriaId !== '') {
    where.items = {
      some: {
        producto: {
          categoriaId
        }
      }
    }
  }

  return where
}

function buildSummary({ pedidosFiltrados, filtros, categoriaId }) {
  const ventasTotales = pedidosFiltrados.reduce((sum, pedido) => sum + Number(pedido.total || 0), 0)
  const cantidadPedidos = pedidosFiltrados.length
  const ticketPromedio = cantidadPedidos > 0 ? Number((ventasTotales / cantidadPedidos).toFixed(2)) : 0

  const productosMap = new Map()
  for (const pedido of pedidosFiltrados) {
    for (const item of pedido.items || []) {
      const itemCategoriaId = item.producto?.categoriaId ?? item.categoriaId ?? null
      if (categoriaId !== null && itemCategoriaId !== null && Number(itemCategoriaId) !== Number(categoriaId)) {
        continue
      }

      const productKey = item.productoId || item.producto?.id
      const productName = item.productoNombre || item.producto?.nombre || item.nombre || `Producto ${productKey}`
      const current = productosMap.get(productKey) || { id: Number(productKey), nombre: productName, unidades: 0 }
      current.unidades += Number(item.cantidad || 0)
      current.nombre = productName
      productosMap.set(productKey, current)
    }
  }

  const topProductos = Array.from(productosMap.values())
    .sort((a, b) => b.unidades - a.unidades || a.nombre.localeCompare(b.nombre))
    .slice(0, 10)

  const pedidosPorMesMap = new Map()
  for (const pedido of pedidosFiltrados) {
    const date = new Date(pedido.creadoEn)
    const mesKey = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`
    pedidosPorMesMap.set(mesKey, (pedidosPorMesMap.get(mesKey) || 0) + 1)
  }

  const pedidosPorMes = Array.from(pedidosPorMesMap.entries())
    .map(([mes, pedidos]) => ({ mes, pedidos }))
    .sort((a, b) => a.mes.localeCompare(b.mes))

  return {
    ventasTotales: Number(ventasTotales.toFixed(2)),
    cantidadPedidos,
    ticketPromedio: Number(ticketPromedio.toFixed(2)),
    topProductos,
    pedidosPorMes,
    filtros
  }
}

async function obtenerReporteVentasMemoria({ desde, hasta, categoriaId } = {}) {
  const { desde: desdeDate, hasta: hastaDate, categoriaId: parsedCategoriaId, filtros } = normalizeFilters({ desde, hasta, categoriaId })

  const allPedidos = Array.from(inMemoryReportState.pedidos.values())
  const pedidosEntregados = allPedidos.filter((pedido) => pedido.estado === 'ENTREGADO')
  const productoCache = new Map()

  const pedidosFiltrados = []
  for (const pedido of pedidosEntregados) {
    const createdAt = new Date(pedido.creadoEn)
    if (desdeDate && createdAt < desdeDate) continue
    if (hastaDate && createdAt > hastaDate) continue

    if (parsedCategoriaId === null) {
      pedidosFiltrados.push(pedido)
      continue
    }

    let incluyeCategoria = false
    for (const item of pedido.items || []) {
      let producto = productoCache.get(item.productoId)
      if (!producto) {
        producto = await prisma.producto.findUnique({ where: { id: item.productoId } })
        productoCache.set(item.productoId, producto)
      }
      if (producto && Number(producto.categoriaId) === Number(parsedCategoriaId)) {
        incluyeCategoria = true
        break
      }
    }
    if (incluyeCategoria) pedidosFiltrados.push(pedido)
  }

  const pedidosConDetalle = []
  for (const pedido of pedidosFiltrados) {
    const itemsConProducto = []
    for (const item of pedido.items || []) {
      let producto = productoCache.get(item.productoId)
      if (!producto) {
        producto = await prisma.producto.findUnique({ where: { id: item.productoId } })
        productoCache.set(item.productoId, producto)
      }

      itemsConProducto.push({
        ...item,
        producto,
        productoNombre: item.productoNombre || item.nombre || producto?.nombre || `Producto ${item.productoId}`
      })
    }

    pedidosConDetalle.push({
      ...pedido,
      items: itemsConProducto
    })
  }

  const summary = buildSummary({ pedidosFiltrados: pedidosConDetalle, filtros, categoriaId: parsedCategoriaId })
  return {
    ...summary,
    detallePedidos: pedidosConDetalle.map((pedido) => ({
      id: pedido.id,
      cliente: pedido.nombreCliente || pedido.usuario?.nombre || 'Cliente',
      creadoEn: pedido.creadoEn,
      total: Number(pedido.total || 0),
      items: (pedido.items || []).map((item) => ({
        producto: item.productoNombre || item.nombre || `Producto ${item.productoId}`,
        productoNombre: item.productoNombre || item.nombre || `Producto ${item.productoId}`,
        cantidad: Number(item.cantidad || 0),
        subtotal: Number(item.subtotal || item.precioUnitario * item.cantidad || 0)
      }))
    }))
  }
}

async function obtenerReporteVentasCompleto({ desde, hasta, categoriaId } = {}) {
  const { desde: parsedDesde, hasta: parsedHasta, categoriaId: parsedCategoriaId, filtros } = normalizeFilters({ desde, hasta, categoriaId })

  if (inMemoryReportState) {
    return obtenerReporteVentasMemoria({ desde: parsedDesde, hasta: parsedHasta, categoriaId: parsedCategoriaId })
  }

  const where = buildOrderWhere({ desde: parsedDesde, hasta: parsedHasta, categoriaId: parsedCategoriaId })
  const pedidos = await prisma.pedido.findMany({
    where,
    include: {
      items: {
        include: {
          producto: true
        }
      }
    },
    orderBy: {
      creadoEn: 'asc'
    }
  })

  const pedidosFiltrados = pedidos.filter((pedido) => {
    if (!pedido || !pedido.items) return false
    if (parsedCategoriaId !== null) {
      return pedido.items.some((item) => item.producto && Number(item.producto.categoriaId) === parsedCategoriaId)
    }
    return true
  })

  const pedidosConDetalle = pedidosFiltrados.map((pedido) => ({
    ...pedido,
    items: (pedido.items || []).map((item) => ({
      ...item,
      productoNombre: item.productoNombre || item.producto?.nombre || `Producto ${item.productoId}`
    }))
  }))

  const summary = buildSummary({ pedidosFiltrados: pedidosConDetalle, filtros, categoriaId: parsedCategoriaId })
  return {
    ...summary,
    detallePedidos: pedidosConDetalle.map((pedido) => ({
      id: pedido.id,
      cliente: pedido.nombreCliente || pedido.usuario?.nombre || 'Cliente',
      creadoEn: pedido.creadoEn,
      total: Number(pedido.total || 0),
      items: (pedido.items || []).map((item) => ({
        producto: item.productoNombre || item.producto?.nombre || `Producto ${item.productoId}`,
        productoNombre: item.productoNombre || item.producto?.nombre || `Producto ${item.productoId}`,
        cantidad: Number(item.cantidad || 0),
        subtotal: Number(item.subtotal || item.precioUnitario * item.cantidad || 0)
      }))
    }))
  }
}

async function obtenerReporteVentas({ desde, hasta, categoriaId } = {}) {
  const data = await obtenerReporteVentasCompleto({ desde, hasta, categoriaId })
  return {
    ventasTotales: data.ventasTotales,
    cantidadPedidos: data.cantidadPedidos,
    ticketPromedio: data.ticketPromedio,
    topProductos: data.topProductos,
    pedidosPorMes: data.pedidosPorMes,
    filtros: data.filtros
  }
}

module.exports = { obtenerReporteVentas, obtenerReporteVentasCompleto }
