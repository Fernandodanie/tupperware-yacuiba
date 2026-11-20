const crypto = require('crypto')
const prisma = require('../../config/database')
const { validar: validarCupon, consumir: consumirCupon } = require('../cupones/cupones.service')
const { reservarUnidad, devolverUnidad } = require('./stock-atomico')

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

function calcularPayloadHash(idUsuario, data, cantidades) {
  const { direccion, direccionId, cuponCodigo } = data || {}
  const lineasOrdenadas = [...cantidades.entries()]
    .sort((a, b) => a[0] - b[0])
    .map(([productoId, cantidad]) => ({ productoId, cantidad }))

  const objetoNormalizado = {
    usuarioId: Number(idUsuario),
    direccion: String(direccion || '').trim(),
    direccionId: (direccionId !== undefined && direccionId !== null && direccionId !== '') ? Number(direccionId) : null,
    cuponCodigo: cuponCodigo ? String(cuponCodigo).trim().toUpperCase() : null,
    items: lineasOrdenadas
  }
  return crypto.createHash('sha256').update(JSON.stringify(objetoNormalizado)).digest('hex')
}

if (process.env.NODE_ENV === 'test') {
  const { users } = require('../auth/test-store')
  const pedidos = new Map()
  const cacheIdempotenciaTest = new Map()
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
    const { direccion, direccionId, items, cuponCodigo, idempotencyKey } = data || {}

    const claveIdempotencia = idempotencyKey ? String(idempotencyKey).trim() : null
    const cantidadesTest = new Map()
    for (const item of items) {
      const pId = parsePositiveInt(item.productoId, 'ID de producto')
      const c = parseInt(item.cantidad)
      cantidadesTest.set(pId, (cantidadesTest.get(pId) || 0) + c)
    }
    const payloadHash = calcularPayloadHash(usuarioIdNum, data, cantidadesTest)

    if (claveIdempotencia && cacheIdempotenciaTest.has(claveIdempotencia)) {
      const pedidoExistente = cacheIdempotenciaTest.get(claveIdempotencia)
      if (pedidoExistente.usuarioId !== usuarioIdNum || (pedidoExistente.requestPayloadHash && pedidoExistente.requestPayloadHash !== payloadHash)) {
        const err = new Error('La clave de idempotencia ya fue utilizada con datos de compra diferentes')
        err.statusCode = 409
        throw err
      }
      return formatPedido(pedidoExistente)
    }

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
      idempotencyKey: claveIdempotencia || ('tw_srv_' + crypto.randomUUID()),
      requestPayloadHash: payloadHash,
      creadoEn: new Date(),
      actualizadoEn: new Date(),
      items: itemsData
    }

    pedidos.set(pedido.id, pedido)
    if (claveIdempotencia) {
      cacheIdempotenciaTest.set(claveIdempotencia, pedido)
    }
    return formatPedido(pedido)
  }

  async function listar(filtros = {}) {
    let arr = Array.from(pedidos.values())
    if (filtros && filtros.estado) {
      arr = arr.filter(p => p.estado === String(filtros.estado).toUpperCase())
    }
    return arr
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
  const pedidosEnVueloProd = new Map()

  async function crear(data, usuarioId) {
    const { direccion, direccionId, items, cuponCodigo, idempotencyKey } = data || {}
    if (!Array.isArray(items) || items.length === 0 || items.length > 80) throw new Error('El pedido debe tener entre 1 y 80 líneas')
    const idUsuario = parsePositiveInt(usuarioId, 'ID de usuario')

    // Un producto repetido en el carrito se acumula para una reserva atómica única.
    const cantidades = new Map()
    for (const item of items) {
      const id = parsePositiveInt(item.productoId, 'Producto')
      const cantidad = Number(item.cantidad)
      if (!Number.isInteger(cantidad) || cantidad <= 0 || cantidad > 1000) throw new Error('Cantidad inválida')
      cantidades.set(id, (cantidades.get(id) || 0) + cantidad)
    }

    const claveIdempotencia = idempotencyKey ? String(idempotencyKey).trim() : null
    const payloadHash = calcularPayloadHash(idUsuario, data, cantidades)

    // 1. Si el cliente envió idempotencyKey, verificar persistencia en PostgreSQL
    if (claveIdempotencia) {
      const pedidoExistente = await prisma.pedido.findUnique({
        where: { idempotencyKey: claveIdempotencia },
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

      if (pedidoExistente) {
        // Verificar si fue usado con datos diferentes o por otro usuario
        if (pedidoExistente.usuarioId !== idUsuario || (pedidoExistente.requestPayloadHash && pedidoExistente.requestPayloadHash !== payloadHash)) {
          const err = new Error('La clave de idempotencia ya fue utilizada con datos de compra diferentes')
          err.statusCode = 409
          throw err
        }
        // Reintento idéntico: devolver el pedido existente sin volver a tocar stock
        return pedidoExistente
      }
    }

    // 2. Control de concurrencia en vuelo por clave
    const lockKey = claveIdempotencia ? `idemp:${claveIdempotencia}` : null
    if (lockKey && pedidosEnVueloProd.has(lockKey)) {
      return await pedidosEnVueloProd.get(lockKey)
    }

    const operacionCrear = (async () => {
      const claveFinal = claveIdempotencia || ('tw_srv_' + crypto.randomUUID())
      const cuponAplicado = cuponCodigo ? await validarCupon(cuponCodigo) : null

      try {
        const nuevoPedido = await prisma.$transaction(async tx => {
          const usuario = await tx.usuario.findUnique({ where: { id: idUsuario } })
          if (!usuario) throw new Error('Usuario no encontrado')
          let direccionTexto = String(direccion || '').trim()
          let idDireccion = null
          if (direccionId !== undefined && direccionId !== null && direccionId !== '') {
            idDireccion = parsePositiveInt(direccionId, 'Dirección')
            const dir = await tx.direccion.findUnique({ where: { id: idDireccion } })
            if (!dir || dir.usuarioId !== idUsuario) throw new Error('Dirección inválida')
            direccionTexto = `${dir.calle}, ${dir.zona}${dir.referencia ? ' (' + dir.referencia + ')' : ''}`
          }
          const lineas = []
          for (const [productoId, cantidad] of [...cantidades].sort((a, b) => a[0] - b[0])) {
            const p = await tx.producto.findUnique({ where: { id: productoId } })
            if (!p || p.estado !== 'ACTIVO') throw new Error(`Producto ${productoId} no disponible`)
            await reservarUnidad(tx, productoId, cantidad)
            lineas.push({ productoId, productoNombre: p.nombre, cantidad, precioUnitario: p.precio, subtotal: roundCurrency(cantidad * p.precio) })
          }
          const subtotal = roundCurrency(lineas.reduce((a, x) => a + x.subtotal, 0))
          const descuento = cuponAplicado ? roundCurrency(subtotal * cuponAplicado.porcentajeDescuento / 100) : 0
          if (cuponAplicado) {
            const filtro = { id: cuponAplicado.id, activo: true }
            if (cuponAplicado.usosMaximos !== null && cuponAplicado.usosMaximos !== undefined) filtro.usosActuales = { lt: cuponAplicado.usosMaximos }
            const actualizado = await tx.cupon.updateMany({ where: filtro, data: { usosActuales: { increment: 1 } } })
            if (actualizado.count !== 1) throw new Error('Cupón agotado o no disponible')
          }
          const pedido = await tx.pedido.create({
            data: {
              usuarioId: idUsuario,
              nombreCliente: usuario.nombre,
              telefono: usuario.telefono,
              direccion: direccionTexto,
              ...(idDireccion ? { direccionId: idDireccion } : {}),
              ...(cuponAplicado ? { cuponId: cuponAplicado.id } : {}),
              subtotal,
              descuentoAplicado: descuento,
              total: roundCurrency(subtotal - descuento),
              estado: 'NUEVO',
              idempotencyKey: claveFinal,
              requestPayloadHash: payloadHash,
              items: { create: lineas }
            },
            include: {
              usuario: { select: { id: true, nombre: true, telefono: true } },
              cupon: { select: { id: true, codigo: true, porcentajeDescuento: true } },
              items: { include: { producto: { select: { id: true, nombre: true } } } }
            }
          })
          for (const [productoId] of cantidades) {
            await tx.producto.updateMany({ where: { id: productoId, stock: 0 }, data: { estado: 'AGOTADO' } })
          }
          return pedido
        }, { timeout: 15000 })

        return nuevoPedido
      } catch (err) {
        // Si ocurrió colisión única en BD por concurrencia exacta de la misma clave:
        if (err.code === 'P2002' && claveIdempotencia) {
          const pedidoExistente = await prisma.pedido.findUnique({
            where: { idempotencyKey: claveIdempotencia },
            include: {
              usuario: { select: { id: true, nombre: true, telefono: true } },
              cupon: { select: { id: true, codigo: true, porcentajeDescuento: true } },
              items: { include: { producto: { select: { id: true, nombre: true } } } }
            }
          })
          if (pedidoExistente) {
            if (pedidoExistente.usuarioId !== idUsuario || (pedidoExistente.requestPayloadHash && pedidoExistente.requestPayloadHash !== payloadHash)) {
              const errConflict = new Error('La clave de idempotencia ya fue utilizada con datos de compra diferentes')
              errConflict.statusCode = 409
              throw errConflict
            }
            return pedidoExistente
          }
        }
        throw err
      }
    })()

    if (lockKey) {
      pedidosEnVueloProd.set(lockKey, operacionCrear)
    }
    try {
      return await operacionCrear
    } finally {
      if (lockKey) {
        pedidosEnVueloProd.delete(lockKey)
      }
    }
  }

  async function listar(filtros = {}) {
    const where = {}
    if (filtros && filtros.estado) {
      where.estado = String(filtros.estado).toUpperCase()
    }
    if (filtros && (filtros.desde || filtros.hasta)) {
      where.creadoEn = {}
      if (filtros.desde) where.creadoEn.gte = new Date(filtros.desde)
      if (filtros.hasta) where.creadoEn.lte = new Date(filtros.hasta)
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

    // Toda cancelación debe liberar stock y cupón en una transacción;
    // el endpoint administrativo de cambio de estado no puede saltarse esa regla.
    if (estadoDeseado === 'CANCELADO') {
      return cancelarPedido(pedidoId, null, { esAdmin: true })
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
    const pedidoId = parsePositiveInt(id,'ID de pedido')
    return prisma.$transaction(async tx => {
      const pedido=await tx.pedido.findUnique({where:{id:pedidoId},include:{items:true}})
      if (!pedido) throw new Error('Pedido no encontrado')
      if (!esAdmin && pedido.usuarioId !== parsePositiveInt(usuarioId,'ID de usuario')) throw new Error('No tienes permiso para cancelar este pedido')
      const cambio=await tx.pedido.updateMany({where:{id:pedidoId,estado:{in:['NUEVO','EN_PROCESO']}},data:{estado:'CANCELADO'}})
      if (cambio.count!==1) throw new Error(`No se puede cancelar un pedido en estado ${pedido.estado}`)
      for (const item of pedido.items) {
        await devolverUnidad(tx,item.productoId,item.cantidad)
        await tx.producto.updateMany({where:{id:item.productoId,estado:'AGOTADO'},data:{estado:'ACTIVO'}})
      }
      if (pedido.cuponId) await tx.cupon.update({where:{id:pedido.cuponId},data:{usosActuales:{decrement:1}}})
      return tx.pedido.findUnique({where:{id:pedidoId},include:{usuario:{select:{id:true,nombre:true,telefono:true}},cupon:true,items:{include:{producto:true}}}})
    })
  }

  module.exports = { crear, listar, listarPorUsuario, obtener, cambiarEstado, cancelarPedido }
}
