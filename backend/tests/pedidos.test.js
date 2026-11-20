require('dotenv').config({ path: '.env.test' })
const request = require('supertest')
const app = require('../src/app')
const prisma = require('../src/config/database')

describe('Pedidos API', () => {
  let clienteToken
  let clienteId
  let adminToken
  let productId

  beforeAll(async () => {
    const regCliente = await request(app)
      .post('/api/auth/registro')
      .send({ nombre: 'Pedido Cliente', telefono: '5557770001', password: 'TestPass123' })

    clienteToken = regCliente.body.token
    clienteId = regCliente.body.usuario.id

    const regAdmin = await request(app)
      .post('/api/auth/registro')
      .send({ nombre: 'Pedido Admin', telefono: '5557770002', password: 'AdminPass123' })

    const jwt = require('jsonwebtoken')
    const adminPayload = jwt.verify(regAdmin.body.token, process.env.CLIENTE_JWT_SECRET)
    adminToken = jwt.sign({ id: adminPayload.id, nombre: adminPayload.nombre, rol: 'ADMIN', tipo: 'admin' }, process.env.JWT_SECRET, { expiresIn: '7d' })

    const categoria = await prisma.categoria.findFirst({ where: { nombre: 'Pedidos Test' } })
      || await prisma.categoria.create({ data: { nombre: 'Pedidos Test' } })

    const adminUsuario = await prisma.usuario.findFirst({ where: { telefono: '5557770002' } })
      || await prisma.usuario.create({
        data: {
          nombre: 'Pedido Admin DB',
          telefono: '5557770002',
          password: 'hashed-admin-password',
          rol: 'ADMIN'
        }
      })

    const productoExistente = await prisma.producto.findFirst({ where: { nombre: 'Producto de prueba' } })
    const producto = productoExistente || await prisma.producto.create({
      data: {
        nombre: 'Producto de prueba',
        descripcion: 'Producto creado para pruebas de pedidos',
        precio: 10.5,
        stock: 100,
        estado: 'ACTIVO',
        categoriaId: categoria.id,
        creadoPor: adminUsuario.id
      }
    })

    productId = producto.id
  })

  test('POST /api/pedidos sin token retorna 401', async () => {
    const res = await request(app)
      .post('/api/pedidos')
      .send({ items: [{ productoId: productId, cantidad: 1, precioUnitario: 10.5 }] })
    expect(res.status).toBe(401)
  })

  test('POST /api/pedidos con token crea pedido', async () => {
    const productoPersistido = await prisma.producto.findUnique({ where: { id: productId } })

    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ items: [{ productoId: productId, nombre: 'Test Producto', cantidad: 2, precioUnitario: 10.5 }] })

    expect(res.status).toBe(201)
    expect(res.body.pedido).toBeDefined()
    expect(res.body.pedido.usuarioId).toBe(clienteId)
    expect(res.body.pedido.nombreCliente).toBe('Pedido Cliente')
    expect(productoPersistido).toBeDefined()
    expect(res.body.pedido.items[0].productoNombre).toBe(productoPersistido.nombre)
    expect(res.body.pedido.estado).toBe('NUEVO')
  })

  test('GET /api/pedidos/mios retorna solo pedidos del cliente conectado', async () => {
    const otherClient = await request(app)
      .post('/api/auth/registro')
      .send({ nombre: 'Otro Cliente', telefono: '5557770003', password: 'TestPass123' })

    const otherToken = otherClient.body.token

    const res = await request(app)
      .get('/api/pedidos/mios')
      .set('Authorization', `Bearer ${clienteToken}`)

    expect(res.status).toBe(200)
    expect(Array.isArray(res.body.pedidos)).toBe(true)
    expect(res.body.pedidos.length).toBeGreaterThan(0)
    expect(res.body.pedidos.every(p => p.usuarioId === clienteId)).toBe(true)

    const resOther = await request(app)
      .get('/api/pedidos/mios')
      .set('Authorization', `Bearer ${otherToken}`)

    expect(resOther.status).toBe(200)
    expect(Array.isArray(resOther.body.pedidos)).toBe(true)
    expect(resOther.body.pedidos.every(p => p.usuarioId !== clienteId)).toBe(true)
  })

  test('GET /api/pedidos/mios acepta filtro por estado', async () => {
    const createRes = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ items: [{ productoId: productId, nombre: 'Test Producto', cantidad: 1, precioUnitario: 10.5 }] })

    const pedidoId = createRes.body.pedido.id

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

    const res = await request(app)
      .get('/api/pedidos/mios?estado=ENTREGADO')
      .set('Authorization', `Bearer ${clienteToken}`)

    expect(res.status).toBe(200)
    expect(Array.isArray(res.body.pedidos)).toBe(true)
    expect(res.body.pedidos.every(p => p.estado === 'ENTREGADO')).toBe(true)
  })

  test('GET /api/pedidos/:id con id inválido retorna 400', async () => {
    const res = await request(app)
      .get('/api/pedidos/not-a-number')
      .set('Authorization', `Bearer ${adminToken}`)

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/inválido/i)
  })

  test('GET /api/pedidos admin retorna pedidos con cliente e items', async () => {
    const res = await request(app)
      .get('/api/pedidos')
      .set('Authorization', `Bearer ${adminToken}`)

    expect(res.status).toBe(200)
    expect(Array.isArray(res.body.pedidos)).toBe(true)
    expect(res.body.pedidos.length).toBeGreaterThan(0)
    expect(res.body.pedidos[0].usuario).toBeDefined()
    expect(res.body.pedidos[0].items).toBeDefined()
  })

  test('PATCH /api/pedidos/:id/cancelar cancela un pedido desde NUEVO', async () => {
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ items: [{ productoId: productId, nombre: 'Test Producto', cantidad: 1, precioUnitario: 10.5 }] })

    const pedidoId = res.body.pedido.id
    const cancelRes = await request(app)
      .patch(`/api/pedidos/${pedidoId}/cancelar`)
      .set('Authorization', `Bearer ${clienteToken}`)

    expect(cancelRes.status).toBe(200)
    expect(cancelRes.body.pedido.estado).toBe('CANCELADO')
  })

  test('PATCH /api/pedidos/:id/cancelar rechaza cancelar desde ENVIADO', async () => {
    const listRes = await request(app)
      .get('/api/pedidos')
      .set('Authorization', `Bearer ${adminToken}`)
    const pedidoId = listRes.body.pedidos[0].id

    await request(app)
      .patch(`/api/pedidos/${pedidoId}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'EN_PROCESO' })

    await request(app)
      .patch(`/api/pedidos/${pedidoId}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'ENVIADO' })

    const res = await request(app)
      .patch(`/api/pedidos/${pedidoId}/cancelar`)
      .set('Authorization', `Bearer ${clienteToken}`)

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/No se puede cancelar/i)
  })

  test('PATCH /api/pedidos/:id/cancelar rechaza pedido de otro usuario', async () => {
    const otherClient = await request(app)
      .post('/api/auth/registro')
      .send({ nombre: 'Otro Cliente', telefono: '5557770004', password: 'TestPass123' })

    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${otherClient.body.token}`)
      .send({ items: [{ productoId: productId, nombre: 'Test Producto', cantidad: 1, precioUnitario: 10.5 }] })

    const pedidoId = res.body.pedido.id
    const cancelRes = await request(app)
      .patch(`/api/pedidos/${pedidoId}/cancelar`)
      .set('Authorization', `Bearer ${clienteToken}`)

    expect(cancelRes.status).toBe(403)
    expect(cancelRes.body.error).toMatch(/permiso/i)
  })

  test('PATCH /api/pedidos/:id/estado avanza estado paso a paso', async () => {
    const listRes = await request(app)
      .get('/api/pedidos')
      .set('Authorization', `Bearer ${adminToken}`)

    const pedidoId = listRes.body.pedidos[0].id

    const res1 = await request(app)
      .patch(`/api/pedidos/${pedidoId}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'EN_PROCESO' })
    expect(res1.status).toBe(200)
    expect(res1.body.pedido.estado).toBe('EN_PROCESO')

    const res2 = await request(app)
      .patch(`/api/pedidos/${pedidoId}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'ENVIADO' })
    expect(res2.status).toBe(200)
    expect(res2.body.pedido.estado).toBe('ENVIADO')

    const res3 = await request(app)
      .patch(`/api/pedidos/${pedidoId}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'ENTREGADO' })
    expect(res3.status).toBe(200)
    expect(res3.body.pedido.estado).toBe('ENTREGADO')
  })

  test('PATCH /api/pedidos/:id/estado no permite salto inválido', async () => {
    const listRes = await request(app)
      .get('/api/pedidos')
      .set('Authorization', `Bearer ${adminToken}`)

    const pedidoId = listRes.body.pedidos[0].id
    const res = await request(app)
      .patch(`/api/pedidos/${pedidoId}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'NUEVO' })

    expect(res.status).toBe(400)
  })
})
