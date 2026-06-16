const prisma = require('../../config/database')

async function crear(data) {
  const { nombreCliente, telefono, direccion, items, total } = data

  if (!nombreCliente || !telefono || !items || items.length === 0) {
    throw new Error('Datos incompletos')
  }

  for (const item of items) {
    const producto = await prisma.producto.findUnique({
      where: { id: parseInt(item.productoId) }
    })
    if (!producto) throw new Error(`Producto ${item.productoId} no encontrado`)
    if (producto.stock < item.cantidad) {
      throw new Error(`Stock insuficiente para: ${producto.nombre}`)
    }
  }

  const pedido = await prisma.pedido.create({
    data: {
      nombreCliente,
      telefono,
      direccion: direccion || '',
      total: parseFloat(total),
      estado: 'NUEVO',
      items: {
        create: items.map(item => ({
          productoId: parseInt(item.productoId),
          cantidad: parseInt(item.cantidad),
          precioUnitario: parseFloat(item.precioUnitario),
          subtotal: parseFloat(item.cantidad) * parseFloat(item.precioUnitario)
        }))
      }
    },
    include: {
      items: {
        include: {
          producto: { select: { id: true, nombre: true } }
        }
      }
    }
  })

  for (const item of items) {
    const producto = await prisma.producto.findUnique({
      where: { id: parseInt(item.productoId) }
    })
    const nuevoStock = producto.stock - parseInt(item.cantidad)
    await prisma.producto.update({
      where: { id: parseInt(item.productoId) },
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
  const pedido = await prisma.pedido.findUnique({
    where: { id: parseInt(id) },
    include: {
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

module.exports = { crear, listar, obtener }
