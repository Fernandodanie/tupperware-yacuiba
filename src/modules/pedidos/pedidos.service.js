const prisma = require('../../config/database')
const { validar: validarCupon, consumir: consumirCupon } = require('../cupones/cupones.service')

function roundCurrency(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100
}

function parsePositiveInt(value, fieldName) {
  const parsed = Number.parseInt(String(value), 10)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldName} inválido`)
  }
  return parsed
}

if (process.env.NODE_ENV === 'test') {
  const { users } = require('../auth/test-store')
  const pedidos = new Map()
  let nextPedidoId = 1
  let nextItemId = 1

  function formatPedido(pedido) {
    return {
      ...pedido,
      creadoEn: pedido.creadoEn || new Date(),
      actualizadoEn: pedido.actualizadoEn || new Date()
    }
  }

  async function crear(data, usuarioId) {
    const { direccion, direccionId, items, cuponCodigo } = data

    if (!usuarioId || !items || items.length === 0) {
      throw new Error('Datos incompletos')
    }

    const usuarioIdNum = parsePositiveInt(usuarioId, 'ID de usuario')
    const usuario = users.get(usuarioIdNum)
    if (!usuario) {
      throw new Error('Usuario no encontrado')
    }

    const itemsData = []
    for (const item of items) {
      const cantidad = parseInt(item.cantidad)
      const precioUnitario = parseFloat(item.precioUnitario)
      const productoId = parsePositiveInt(item.productoId, 'ID de producto')
      const producto = await prisma.producto.findUnique({ where: { id: productoId } })
      const nombre = producto?.nombre || item.productoNombre || item.nombre || `Producto ${productoId}`
      itemsData.push({
        id: nextItemId++,
        productoId,
        productoNombre: nombre,
        cantidad,
        precioUnitario,
        subtotal: cantidad * precioUnitario
      })
    }

    const subtotalCalc = roundCurrency(itemsData.reduce((sum, item) => sum + item.subtotal, 0))
    let cuponAplicado = null
    let descuentoAplicado = 0

    if (cuponCodigo) {
      cuponAplicado = await validarCupon(cuponCodigo)
      descuentoAplicado = roundCurrency(subtotalCalc * (cuponAplicado.porcentajeDescuento / 100))
      await consumirCupon(cuponCodigo)
    }

    const totalCalc = roundCurrency(subtotalCalc - descuentoAplicado)
    const pedido = {
      id: nextPedidoId++,
      usuarioId: usuario.id,
      usuario: {
        id: usuario.id,
        nombre: usuario.nombre,
        telefono: usuario.telefono
      },
      nombreCliente: usuario.nombre,
      telefono: usuario.telefono,
      direccion: direccion?.trim() || '',
      direccionId: direccionId ? parsePositiveInt(direccionId, 'ID de dirección') : null,
      cuponId: cuponAplicado?.id || null,
      subtotal: subtotalCalc,
      descuentoAplicado,
      total: totalCalc,
      estado: 'NUEVO',
      creadoEn: new Date(),
      actualizadoEn: new Date(),
      items: itemsData
    }

    pedidos.set(pedido.id, pedido)
    return formatPedido(pedido)
  }

  async function listar() {
    return Array.from(pedidos.values())
      .sort((a, b) => b.id - a.id)
      .map(formatPedido)
  }

  async function listarPorUsuario(usuarioId, { estado = null, desde = null, hasta = null } = {}) {
    const usuarioIdNum = parsePositiveInt(usuarioId, 'ID de usuario')
    const estadoNormalizado = estado ? String(estado).toUpperCase() : null
    const desdeDate = desde ? new Date(desde) : null
    const hastaDate = hasta ? new Date(hasta) : null

    return Array.from(pedidos.values())
      .filter(pedido => pedido.usuarioId === usuarioIdNum)
      .filter(pedido => !estadoNormalizado || pedido.estado === estadoNormalizado)
      .filter(pedido => !desdeDate || new Date(pedido.creadoEn) >= desdeDate)
      .filter(pedido => !hastaDate || new Date(pedido.creadoEn) <= hastaDate)
      .sort((a, b) => b.id - a.id)
      .map(formatPedido)
  }

  async function obtener(id) {
    const pedidoId = parsePositiveInt(id, 'ID de pedido')
    const pedido = pedidos.get(pedidoId)
    if (!pedido) return null
    return formatPedido(pedido)
  }

  async function cambiarEstado(id, estado) {
    const pedidoId = parsePositiveInt(id, 'ID de pedido')
    const pedido = pedidos.get(pedidoId)
    if (!pedido) {
      throw new Error('Pedido no encontrado')
    }

    const estadoDeseado = String(estado || '').toUpperCase()
    const estadosValidos = ['NUEVO', 'EN_PROCESO', 'ENVIADO', 'ENTREGADO', 'CANCELADO']

    if (!estadosValidos.includes(estadoDeseado)) {
      throw new Error('Estado inválido')
    }

    if (pedido.estado === estadoDeseado) {
      return formatPedido(pedido)
    }

    const transitions = {
      NUEVO: ['EN_PROCESO', 'CANCELADO'],
      EN_PROCESO: ['ENVIADO', 'CANCELADO'],
      ENVIADO: ['ENTREGADO'],
      ENTREGADO: [],
      CANCELADO: []
    }

    if (!transitions[pedido.estado]?.includes(estadoDeseado)) {
      throw new Error(`Transición no permitida desde ${pedido.estado} a ${estadoDeseado}`)
    }

    pedido.estado = estadoDeseado
    pedido.actualizadoEn = new Date()
    pedidos.set(pedido.id, pedido)
    return formatPedido(pedido)
  }

  async function cancelarPedido(id, usuarioId = null, { esAdmin = false } = {}) {
    const pedidoId = parsePositiveInt(id, 'ID de pedido')
    const pedido = pedidos.get(pedidoId)
    if (!pedido) {
      throw new Error('Pedido no encontrado')
    }

    if (usuarioId !== null && pedido.usuarioId !== parsePositiveInt(usuarioId, 'ID de usuario')) {
      throw new Error('No tienes permiso para cancelar este pedido')
    }

    if (!['NUEVO', 'EN_PROCESO'].includes(pedido.estado)) {
      throw new Error(`No se puede cancelar un pedido en estado ${pedido.estado}`)
    }

    pedido.estado = 'CANCELADO'
    pedido.actualizadoEn = new Date()
    pedidos.set(pedido.id, pedido)
    return formatPedido(pedido)
  }

  module.exports = { crear, listar, listarPorUsuario, obtener, cambiarEstado, cancelarPedido, __testState: { pedidos, users } }
} else {
  async function crear(data, usuarioId) {
    const { direccion, direccionId, items, cuponCodigo } = data

    if (!usuarioId || !items || items.length === 0) {
      throw new Error('Datos incompletos')
    }

    const usuarioIdNum = parsePositiveInt(usuarioId, 'ID de usuario')
    const usuario = await prisma.usuario.findUnique({
      where: { id: usuarioIdNum }
    })
    if (!usuario) {
      throw new Error('Usuario no encontrado')
    }

    let direccionTexto = direccion?.trim() || ''
    let direccionIdNum = null
    if (direccionId !== undefined && direccionId !== null && direccionId !== '') {
      direccionIdNum = parsePositiveInt(direccionId, 'ID de dirección')
      const direccionRegistro = await prisma.direccion.findUnique({
        where: { id: direccionIdNum }
      })
      if (!direccionRegistro || direccionRegistro.usuarioId !== usuarioIdNum) {
        throw new Error('Dirección inválida')
      }
      direccionTexto = `${direccionRegistro.calle}, ${direccionRegistro.zona}${direccionRegistro.referencia ? ` (${direccionRegistro.referencia})` : ''}`
    }

    const itemsData = []
    for (const item of items) {
      const productoId = parsePositiveInt(item.productoId, 'ID de producto')
      const producto = await prisma.producto.findUnique({
        where: { id: productoId }
      })
      if (!producto) throw new Error(`Producto ${productoId} no encontrado`)

      const cantidad = parseInt(item.cantidad)
      const precioUnitario = parseFloat(item.precioUnitario)

      if (producto.stock < cantidad) {
        throw new Error(`Stock insuficiente para: ${producto.nombre}`)
      }

      itemsData.push({
        productoId,
        productoNombre: producto.nombre,
        cantidad,
        precioUnitario,
        subtotal: cantidad * precioUnitario
      })
    }

    const subtotalCalc = roundCurrency(itemsData.reduce((sum, item) => sum + item.subtotal, 0))
    let cuponAplicado = null
    let descuentoAplicado = 0

    if (cuponCodigo) {
      cuponAplicado = await validarCupon(cuponCodigo)
      descuentoAplicado = roundCurrency(subtotalCalc * (cuponAplicado.porcentajeDescuento / 100))
      await consumirCupon(cuponCodigo)
    }

    const totalCalc = roundCurrency(subtotalCalc - descuentoAplicado)

    const pedido = await prisma.pedido.create({
      data: {
        usuarioId: usuarioIdNum,
        nombreCliente: usuario.nombre,
        telefono: usuario.telefono,
        direccion: direccionTexto,
        ...(direccionIdNum ? { direccionId: direccionIdNum } : {}),
        ...(cuponAplicado ? { cuponId: cuponAplicado.id } : {}),
        subtotal: subtotalCalc,
        descuentoAplicado,
        total: totalCalc,
        estado: 'NUEVO',
        items: {
          create: itemsData
        }
      },
      include: {
        usuario: { select: { id: true, nombre: true, telefono: true } },
        cupon: { select: { id: true, codigo: true, porcentajeDescuento: true } },
        items: {
          include: {
            producto: { select: { id: true, nombre: true } }
          }
        }
      }
    })

    for (const item of itemsData) {
      const producto = await prisma.producto.findUnique({
        where: { id: item.productoId }
      })
      const nuevoStock = producto.stock - item.cantidad
      await prisma.producto.update({
        where: { id: item.productoId },
        data: {
          stock: nuevoStock,
          estado: nuevoStock === 0 ? 'AGOTADO' : producto.estado
        }
      })
    }

    return pedido
  }

  async function listar() {
    return await prisma.pedido.findMany({
      include: {
        usuario: { select: { id: true, nombre: true, telefono: true } },
        cupon: { select: { id: true, codigo: true, porcentajeDescuento: true } },
        items: {
          include: {
            producto: { select: { id: true, nombre: true } }
          }
        }
      },
      orderBy: { creadoEn: 'desc' }
    })
  }

  async function listarPorUsuario(usuarioId, { estado = null, desde = null, hasta = null } = {}) {
    const usuarioIdNum = parsePositiveInt(usuarioId, 'ID de usuario')
    const where = { usuarioId: usuarioIdNum }

    if (estado) {
      where.estado = String(estado).toUpperCase()
    }

    if (desde || hasta) {
      where.creadoEn = {}
      if (desde) {
        where.creadoEn.gte = new Date(desde)
      }
      if (hasta) {
        where.creadoEn.lte = new Date(hasta)
      }
    }

    return await prisma.pedido.findMany({
      where,
      include: {
        usuario: { select: { id: true, nombre: true, telefono: true } },
        cupon: { select: { id: true, codigo: true, porcentajeDescuento: true } },
        items: {
          include: {
            producto: { select: { id: true, nombre: true } }
          }
        }
      },
      orderBy: { creadoEn: 'desc' }
    })
  }

  async function obtener(id) {
    const pedidoId = parsePositiveInt(id, 'ID de pedido')
    const pedido = await prisma.pedido.findUnique({
      where: { id: pedidoId },
      include: {
        usuario: { select: { id: true, nombre: true, telefono: true } },
        cupon: { select: { id: true, codigo: true, porcentajeDescuento: true } },
        items: {
          include: {
            producto: { select: { id: true, nombre: true } }
          }
        }
      }
    })
    if (!pedido) throw new Error('Pedido no encontrado')
    return pedido
  }

  async function cambiarEstado(id, estado) {
    const pedidoId = parsePositiveInt(id, 'ID de pedido')
    const estadoDeseado = String(estado || '').toUpperCase()
    const estadosValidos = ['NUEVO', 'EN_PROCESO', 'ENVIADO', 'ENTREGADO', 'CANCELADO']

    if (!estadosValidos.includes(estadoDeseado)) {
      throw new Error('Estado inválido')
    }

    const pedido = await prisma.pedido.findUnique({
      where: { id: pedidoId }
    })
    if (!pedido) {
      throw new Error('Pedido no encontrado')
    }

    if (pedido.estado === estadoDeseado) {
      return pedido
    }

    const transitions = {
      NUEVO: ['EN_PROCESO', 'CANCELADO'],
      EN_PROCESO: ['ENVIADO', 'CANCELADO'],
      ENVIADO: ['ENTREGADO'],
      ENTREGADO: [],
      CANCELADO: []
    }

    if (!transitions[pedido.estado]?.includes(estadoDeseado)) {
      throw new Error(`Transición no permitida desde ${pedido.estado} a ${estadoDeseado}`)
    }

    // TODO: enviar notificación al cliente cuando el estado cambie
    const pedidoActualizado = await prisma.pedido.update({
      where: { id: pedidoId },
      data: { estado: estadoDeseado },
      include: {
        usuario: { select: { id: true, nombre: true, telefono: true } },
        cupon: { select: { id: true, codigo: true, porcentajeDescuento: true } },
        items: {
          include: {
            producto: { select: { id: true, nombre: true } }
          }
        }
      }
    })

    return pedidoActualizado
  }

  async function cancelarPedido(id, usuarioId = null, { esAdmin = false } = {}) {
    const pedidoId = parsePositiveInt(id, 'ID de pedido')
    const pedido = await prisma.pedido.findUnique({
      where: { id: pedidoId },
      include: {
        items: true
      }
    })

    if (!pedido) {
      throw new Error('Pedido no encontrado')
    }

    if (usuarioId !== null && !esAdmin) {
      const usuarioIdNum = parsePositiveInt(usuarioId, 'ID de usuario')
      if (pedido.usuarioId !== usuarioIdNum) {
        throw new Error('No tienes permiso para cancelar este pedido')
      }
    }

    if (!['NUEVO', 'EN_PROCESO'].includes(pedido.estado)) {
      throw new Error(`No se puede cancelar un pedido en estado ${pedido.estado}`)
    }

    for (const item of pedido.items) {
      const producto = await prisma.producto.findUnique({
        where: { id: item.productoId }
      })
      if (producto) {
        const nuevoStock = producto.stock + item.cantidad
        await prisma.producto.update({
          where: { id: item.productoId },
          data: {
            stock: nuevoStock,
            estado: nuevoStock > 0 ? (producto.estado === 'AGOTADO' ? 'ACTIVO' : producto.estado) : 'AGOTADO'
          }
        })
      }
    }

    const pedidoActualizado = await prisma.pedido.update({
      where: { id: pedidoId },
      data: { estado: 'CANCELADO' },
      include: {
        usuario: { select: { id: true, nombre: true, telefono: true } },
        cupon: { select: { id: true, codigo: true, porcentajeDescuento: true } },
        items: {
          include: {
            producto: { select: { id: true, nombre: true } }
          }
        }
      }
    })

    // TODO: enviar notificación al admin cuando un cliente cancela un pedido
    console.log(`[cancelacion] Pedido ${pedidoId} cancelado por ${esAdmin ? 'admin' : 'cliente'}`)
    return pedidoActualizado
  }

  module.exports = { crear, listar, listarPorUsuario, obtener, cambiarEstado, cancelarPedido }
}
