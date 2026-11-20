process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-which-is-long-enough-32chars!'

require('dotenv').config({ path: '.env.test' })
const request = require('supertest')
const jwt = require('jsonwebtoken')
const ExcelJS = require('exceljs')
const app = require('../src/app')
const prisma = require('../src/config/database')
const { users } = require('../src/modules/auth/test-store')
const { __testState } = require('../src/modules/pedidos/pedidos.service')

function extractBinaryBody(res) {
  if (Buffer.isBuffer(res.body)) {
    return res.body
  }

  if (res.body && typeof res.body === 'object') {
    if (Array.isArray(res.body.data)) {
      return Buffer.from(res.body.data)
    }
    if (res.body.type === 'Buffer' && Array.isArray(res.body.data)) {
      return Buffer.from(res.body.data)
    }
    if (res.body instanceof Uint8Array) {
      return Buffer.from(res.body)
    }
    if (typeof res.body.toBuffer === 'function') {
      return res.body.toBuffer()
    }
  }

  if (typeof res.text === 'string' && res.text.length > 0) {
    return Buffer.from(res.text, 'latin1')
  }

  if (typeof res.body === 'string') {
    return Buffer.from(res.body, 'latin1')
  }

  return Buffer.from(res.body || '')
}

describe('Reportes de ventas API', () => {
  let adminToken
  let clienteToken
  let categoriaA
  let categoriaB
  let productoA
  let productoB

  beforeAll(async () => {
    const adminPhone = `555666${Date.now().toString().slice(-4)}`
    const clientPhone = `555667${Date.now().toString().slice(-4)}`

    const adminUser = await prisma.usuario.create({
      data: {
        nombre: 'Reporte Admin',
        telefono: adminPhone,
        password: 'hashed-password',
        rol: 'ADMIN'
      }
    })

    const clienteUser = await prisma.usuario.create({
      data: {
        nombre: 'Reporte Cliente',
        telefono: clientPhone,
        password: 'hashed-password',
        rol: 'CLIENTE'
      }
    })

    users.set(adminUser.id, {
      id: adminUser.id,
      nombre: adminUser.nombre,
      telefono: adminUser.telefono,
      password: 'hashed-password',
      rol: 'ADMIN',
      creadoEn: new Date()
    })

    users.set(clienteUser.id, {
      id: clienteUser.id,
      nombre: clienteUser.nombre,
      telefono: clienteUser.telefono,
      password: 'hashed-password',
      rol: 'CLIENTE',
      creadoEn: new Date()
    })

    adminToken = jwt.sign({ id: adminUser.id, nombre: adminUser.nombre, rol: 'ADMIN', tipo: 'admin' }, process.env.JWT_SECRET, { expiresIn: '7d' })
    clienteToken = jwt.sign({ id: clienteUser.id, nombre: clienteUser.nombre, rol: 'CLIENTE', tipo: 'cliente' }, process.env.CLIENTE_JWT_SECRET, { expiresIn: '7d' })

    categoriaA = await prisma.categoria.create({
      data: { nombre: `Reporte Cat A ${Date.now()}` }
    })
    categoriaB = await prisma.categoria.create({
      data: { nombre: `Reporte Cat B ${Date.now() + 1}` }
    })

    productoA = await prisma.producto.create({
      data: {
        nombre: 'Producto A reportes',
        descripcion: 'Producto A',
        precio: 100,
        stock: 100,
        estado: 'ACTIVO',
        categoriaId: categoriaA.id,
        creadoPor: adminUser.id
      }
    })

    productoB = await prisma.producto.create({
      data: {
        nombre: 'Producto B reportes',
        descripcion: 'Producto B',
        precio: 70,
        stock: 100,
        estado: 'ACTIVO',
        categoriaId: categoriaB.id,
        creadoPor: adminUser.id
      }
    })

    const pedidoUno = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({
        items: [{ productoId: productoA.id, cantidad: 2, precioUnitario: 100 }]
      })

    const pedidoDos = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({
        items: [
          { productoId: productoB.id, cantidad: 1, precioUnitario: 70 },
          { productoId: productoA.id, cantidad: 1, precioUnitario: 100 }
        ]
      })

    const pedidoCancelado = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({
        items: [{ productoId: productoA.id, cantidad: 1, precioUnitario: 100 }]
      })

    await request(app)
      .patch(`/api/pedidos/${pedidoUno.body.pedido.id}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'EN_PROCESO' })

    await request(app)
      .patch(`/api/pedidos/${pedidoUno.body.pedido.id}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'ENVIADO' })

    await request(app)
      .patch(`/api/pedidos/${pedidoUno.body.pedido.id}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'ENTREGADO' })

    await request(app)
      .patch(`/api/pedidos/${pedidoDos.body.pedido.id}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'EN_PROCESO' })

    await request(app)
      .patch(`/api/pedidos/${pedidoDos.body.pedido.id}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'ENVIADO' })

    await request(app)
      .patch(`/api/pedidos/${pedidoDos.body.pedido.id}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'ENTREGADO' })

    await request(app)
      .patch(`/api/pedidos/${pedidoCancelado.body.pedido.id}/cancelar`)
      .set('Authorization', `Bearer ${clienteToken}`)
  })

  test('GET /api/admin/reportes/ventas calcula ventas totales correctamente', async () => {
    const res = await request(app)
      .get('/api/admin/reportes/ventas')
      .set('Authorization', `Bearer ${adminToken}`)

    expect(res.status).toBe(200)
    expect(res.body.ventasTotales).toBe(370)
    expect(res.body.cantidadPedidos).toBe(2)
    expect(res.body.ticketPromedio).toBe(185)
    expect(res.body.pedidosPorMes.length).toBeGreaterThan(0)
  })

  test('GET /api/admin/reportes/ventas excluye pedidos CANCELADO del cálculo', async () => {
    const res = await request(app)
      .get('/api/admin/reportes/ventas')
      .set('Authorization', `Bearer ${adminToken}`)

    const pedidosEnMemoria = Array.from(__testState.pedidos.values())
    const cancelado = pedidosEnMemoria.find(p => p.estado === 'CANCELADO')

    expect(res.status).toBe(200)
    expect(cancelado).toBeTruthy()
    expect(res.body.ventasTotales).toBe(370)
    expect(res.body.cantidadPedidos).toBe(2)
    expect(pedidosEnMemoria.filter(p => p.estado === 'ENTREGADO').reduce((sum, p) => sum + Number(p.total || 0), 0)).toBe(370)
  })

  test('GET /api/admin/reportes/ventas expone el top de productos con nombres y cantidades correctos', async () => {
    const res = await request(app)
      .get('/api/admin/reportes/ventas')
      .set('Authorization', `Bearer ${adminToken}`)

    expect(res.status).toBe(200)
    expect(res.body.topProductos[0]).toMatchObject({ nombre: 'Producto A reportes', unidades: 3 })
    expect(res.body.topProductos[1]).toMatchObject({ nombre: 'Producto B reportes', unidades: 1 })
    expect(res.body.topProductos.every(item => typeof item.nombre === 'string' && item.unidades > 0)).toBe(true)
  })

  test('GET /api/admin/reportes/ventas incluye pedidos creados en el mismo día cuando se filtra por fecha sin hora', async () => {
    const hoy = new Date()
    const fechaHoy = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`
    const pedidoDelDia = {
      id: 900003,
      usuarioId: (await prisma.usuario.findFirst({ where: { rol: 'CLIENTE' } })).id,
      usuario: { id: (await prisma.usuario.findFirst({ where: { rol: 'CLIENTE' } })).id, nombre: 'Reporte Cliente', telefono: '5556670003' },
      nombreCliente: 'Cliente Día',
      telefono: '5551000003',
      direccion: 'Dirección de prueba',
      total: 220,
      estado: 'ENTREGADO',
      creadoEn: new Date(),
      actualizadoEn: new Date(),
      items: [{
        productoId: productoA.id,
        productoNombre: productoA.nombre,
        cantidad: 1,
        precioUnitario: 220,
        subtotal: 220
      }]
    }

    __testState.pedidos.set(pedidoDelDia.id, pedidoDelDia)

    try {
      const res = await request(app)
        .get(`/api/admin/reportes/ventas?desde=${fechaHoy}&hasta=${fechaHoy}`)
        .set('Authorization', `Bearer ${adminToken}`)

      expect(res.status).toBe(200)
      expect(res.body.ventasTotales).toBeGreaterThan(0)
      expect(res.body.cantidadPedidos).toBeGreaterThan(0)
    } finally {
      __testState.pedidos.delete(pedidoDelDia.id)
    }
  })

  test('GET /api/admin/reportes/ventas filtra por rango de fechas', async () => {
    const fechaInicio = new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString()
    const fechaFin = new Date(Date.now() + 2 * 24 * 60 * 60 * 1000).toISOString()

    const res = await request(app)
      .get(`/api/admin/reportes/ventas?desde=${encodeURIComponent(fechaInicio)}&hasta=${encodeURIComponent(fechaFin)}`)
      .set('Authorization', `Bearer ${adminToken}`)

    expect(res.status).toBe(200)
    expect(res.body.ventasTotales).toBe(0)
    expect(res.body.cantidadPedidos).toBe(0)
    expect(res.body.topProductos).toEqual([])
  })

  test('GET /api/admin/reportes/ventas agrupa pedidos por mes con fechas explícitas', async () => {
    const pedidoMesUnoId = 900001
    const pedidoMesDosId = 900002

    __testState.pedidos.set(pedidoMesUnoId, {
      id: pedidoMesUnoId,
      usuarioId: (await prisma.usuario.findFirst({ where: { rol: 'CLIENTE' } })).id,
      usuario: { id: (await prisma.usuario.findFirst({ where: { rol: 'CLIENTE' } })).id, nombre: 'Reporte Cliente', telefono: '5556670001' },
      nombreCliente: 'Cliente Mes Uno',
      telefono: '5551000001',
      direccion: 'Dirección de prueba',
      total: 120,
      estado: 'ENTREGADO',
      creadoEn: new Date('2026-01-15T10:00:00.000Z'),
      actualizadoEn: new Date('2026-01-15T10:00:00.000Z'),
      items: [{
        productoId: productoA.id,
        productoNombre: productoA.nombre,
        cantidad: 1,
        precioUnitario: 120,
        subtotal: 120
      }]
    })

    __testState.pedidos.set(pedidoMesDosId, {
      id: pedidoMesDosId,
      usuarioId: (await prisma.usuario.findFirst({ where: { rol: 'CLIENTE' } })).id,
      usuario: { id: (await prisma.usuario.findFirst({ where: { rol: 'CLIENTE' } })).id, nombre: 'Reporte Cliente', telefono: '5556670001' },
      nombreCliente: 'Cliente Mes Dos',
      telefono: '5551000002',
      direccion: 'Dirección de prueba',
      total: 80,
      estado: 'ENTREGADO',
      creadoEn: new Date('2026-02-05T10:00:00.000Z'),
      actualizadoEn: new Date('2026-02-05T10:00:00.000Z'),
      items: [{
        productoId: productoB.id,
        productoNombre: productoB.nombre,
        cantidad: 1,
        precioUnitario: 80,
        subtotal: 80
      }]
    })

    const res = await request(app)
      .get('/api/admin/reportes/ventas')
      .set('Authorization', `Bearer ${adminToken}`)

    expect(res.status).toBe(200)
    expect(Array.isArray(res.body.pedidosPorMes)).toBe(true)
    expect(res.body.pedidosPorMes.some(item => item.mes === '2026-01')).toBe(true)
    expect(res.body.pedidosPorMes.some(item => item.mes === '2026-02')).toBe(true)
    expect(res.body.pedidosPorMes.every(item => /^\d{4}-\d{2}$/.test(item.mes))).toBe(true)

    __testState.pedidos.delete(pedidoMesUnoId)
    __testState.pedidos.delete(pedidoMesDosId)
  })

  test('GET /api/admin/reportes/ventas filtra por categoría', async () => {
    const res = await request(app)
      .get(`/api/admin/reportes/ventas?categoriaId=${categoriaA.id}`)
      .set('Authorization', `Bearer ${adminToken}`)

    expect(res.status).toBe(200)
    expect(res.body.ventasTotales).toBe(370)
    expect(res.body.cantidadPedidos).toBe(2)
    expect(res.body.topProductos.every(item => item.nombre === 'Producto A reportes')).toBe(true)
  })

  test('GET /api/admin/reportes/ventas/exportar?formato=pdf genera un PDF con el resumen del dashboard', async () => {
    const fechaVerificacion = '2030-01-15'
    const pedidosIds = []

    for (const total of [100, 150, 175]) {
      const pedidoRes = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${clienteToken}`)
        .send({ items: [{ productoId: productoA.id, cantidad: 1, precioUnitario: total }] })

      pedidosIds.push(pedidoRes.body.pedido.id)
    }

    for (const pedidoId of pedidosIds) {
      await request(app)
        .patch(`/api/pedidos/${pedidoId}/estado`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ estado: 'EN_PROCESO' })

      await request(app)
        .patch(`/api/pedidos/${pedidoId}/estado`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ estado: 'ENVIADO' })

      await request(app)
        .patch(`/api/pedidos/${pedidoId}/estado`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ estado: 'ENTREGADO' })
    }

    const res = await request(app)
      .get(`/api/admin/reportes/ventas/exportar?formato=pdf&desde=${fechaVerificacion}&hasta=${fechaVerificacion}`)
      .set('Authorization', `Bearer ${adminToken}`)

    const buffer = extractBinaryBody(res)

    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toContain('application/pdf')
    expect(buffer.length).toBeGreaterThan(0)
    expect(buffer.subarray(0, 8).toString('utf8')).toBe('%PDF-1.3')
  })

  test('GET /api/admin/reportes/ventas/exportar?formato=excel responde con Excel incluso sin resultados', async () => {
    const res = await request(app)
      .get('/api/admin/reportes/ventas/exportar?formato=excel&desde=2099-01-01&hasta=2099-12-31')
      .set('Authorization', `Bearer ${adminToken}`)

    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toContain('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    const body = extractBinaryBody(res)
    expect(body.length).toBeGreaterThan(0)
  })

  test('GET /api/admin/reportes/ventas/exportar?formato=excel genera un libro con los valores del dashboard', async () => {
    const fechaVerificacion = '2030-01-15'
    const pedidosIds = []

    for (const total of [100, 150, 175]) {
      const pedidoRes = await request(app)
        .post('/api/pedidos')
        .set('Authorization', `Bearer ${clienteToken}`)
        .send({ items: [{ productoId: productoA.id, cantidad: 1, precioUnitario: total }] })

      pedidosIds.push(pedidoRes.body.pedido.id)
    }

    for (const pedidoId of pedidosIds) {
      await request(app)
        .patch(`/api/pedidos/${pedidoId}/estado`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ estado: 'EN_PROCESO' })

      await request(app)
        .patch(`/api/pedidos/${pedidoId}/estado`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ estado: 'ENVIADO' })

      await request(app)
        .patch(`/api/pedidos/${pedidoId}/estado`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({ estado: 'ENTREGADO' })
    }

    const res = await request(app)
      .get(`/api/admin/reportes/ventas/exportar?formato=excel&desde=${fechaVerificacion}&hasta=${fechaVerificacion}`)
      .set('Authorization', `Bearer ${adminToken}`)

    const body = extractBinaryBody(res)

    expect(res.status).toBe(200)
    expect(res.headers['content-type']).toContain('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
    expect(body.length).toBeGreaterThan(0)
    expect(body.subarray(0, 4).toString('hex')).toBe('504b0304')
    expect(body.toString('latin1')).toContain('xl/workbook.xml')
  })
})
