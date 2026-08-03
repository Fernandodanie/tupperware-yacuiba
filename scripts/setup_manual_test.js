const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '../.env') })
const prisma = require('../src/config/database')

async function main() {
  const adminPassword = process.env.ADMIN_PASSWORD || 'AdminTemp!'
  const clientPassword = process.env.CLIENT_PASSWORD || 'TestPass123'
  const adminTelefono = '0000000001'
  const clienteTelefono = '900421459'

  const hashedAdmin = await bcrypt.hash(adminPassword, 10)
  const hashedClient = await bcrypt.hash(clientPassword, 10)

  const admin = await prisma.usuario.upsert({
    where: { telefono: adminTelefono },
    update: {
      nombre: 'Admin Manual',
      password: hashedAdmin,
      rol: 'ADMIN'
    },
    create: {
      nombre: 'Admin Manual',
      telefono: adminTelefono,
      password: hashedAdmin,
      rol: 'ADMIN'
    }
  })

  const client = await prisma.usuario.upsert({
    where: { telefono: clienteTelefono },
    update: {
      nombre: 'Cliente Polling',
      password: hashedClient,
      rol: 'CLIENTE'
    },
    create: {
      nombre: 'Cliente Polling',
      telefono: clienteTelefono,
      password: hashedClient,
      rol: 'CLIENTE'
    }
  })

  const categoria = await prisma.categoria.upsert({
    where: { nombre: 'Prueba Polling' },
    update: {},
    create: { nombre: 'Prueba Polling' }
  })

  let producto = await prisma.producto.findFirst({
    where: { nombre: 'Producto Polling' }
  })

  if (!producto) {
    producto = await prisma.producto.create({
      data: {
        nombre: 'Producto Polling',
        descripcion: 'Producto creado para la prueba manual de pedidos',
        precio: 60,
        stock: 10,
        estado: 'ACTIVO',
        categoriaId: categoria.id,
        creadoPor: admin.id
      }
    })
  } else {
    producto = await prisma.producto.update({
      where: { id: producto.id },
      data: {
        descripcion: 'Producto creado para la prueba manual de pedidos',
        precio: 60,
        stock: 10,
        estado: 'ACTIVO',
        categoriaId: categoria.id,
        creadoPor: admin.id
      }
    })
  }

  let pedido = await prisma.pedido.findFirst({
    where: { usuarioId: client.id },
    orderBy: { creadoEn: 'desc' }
  })

  if (!pedido || pedido.estado === 'ENTREGADO' || pedido.estado === 'CANCELADO') {
    pedido = await prisma.pedido.create({
      data: {
        usuarioId: client.id,
        nombreCliente: client.nombre,
        telefono: client.telefono,
        direccion: 'Casa prueba',
        total: 60,
        estado: 'EN_PROCESO',
        items: {
          create: [{
            productoId: producto.id,
            productoNombre: producto.nombre,
            cantidad: 1,
            precioUnitario: producto.precio,
            subtotal: producto.precio
          }]
        }
      },
      include: {
        usuario: true,
        items: true
      }
    })

    await prisma.producto.update({
      where: { id: producto.id },
      data: {
        stock: Math.max(0, producto.stock - 1)
      }
    })
  }

  const clientToken = jwt.sign({ id: client.id, nombre: client.nombre, rol: 'CLIENTE' }, process.env.JWT_SECRET, { expiresIn: '7d' })
  const adminToken = jwt.sign({ id: admin.id, nombre: admin.nombre, rol: 'ADMIN' }, process.env.JWT_SECRET, { expiresIn: '7d' })

  console.log('ADMIN_CRED', { telefono: adminTelefono, password: adminPassword, token: adminToken })
  console.log('CLIENT_CRED', { telefono: clienteTelefono, password: clientPassword, token: clientToken })
  console.log('PEDIDO', { id: pedido.id, estado: pedido.estado, direccion: pedido.direccion, total: pedido.total, usuarioId: pedido.usuarioId })
}

main().catch(err => {
  console.error(err)
  process.exit(1)
}).finally(() => prisma.$disconnect())
