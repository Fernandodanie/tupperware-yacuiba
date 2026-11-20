require('dotenv').config({ path: '.env.test' })
const request = require('supertest')
const app = require('../src/app')

describe('Cupones API', () => {
  let clienteToken
  let adminToken

  beforeAll(async () => {
    const regCliente = await request(app)
      .post('/api/auth/registro')
      .send({ nombre: 'Cupón Cliente', telefono: '5558880001', password: 'TestPass123' })

    clienteToken = regCliente.body.token

    const regAdmin = await request(app)
      .post('/api/auth/registro')
      .send({ nombre: 'Cupón Admin', telefono: '5558880002', password: 'AdminPass123' })

    const jwt = require('jsonwebtoken')
    const adminPayload = jwt.verify(regAdmin.body.token, process.env.CLIENTE_JWT_SECRET)
    adminToken = jwt.sign({ id: adminPayload.id, nombre: adminPayload.nombre, rol: 'ADMIN', tipo: 'admin' }, process.env.JWT_SECRET, { expiresIn: '7d' })
  })

  test('POST /api/cupones crea un cupón y rechaza duplicados por código', async () => {
    const createRes = await request(app)
      .post('/api/cupones')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        codigo: 'VERANO10',
        descripcion: 'Descuento de verano',
        porcentajeDescuento: 10,
        activo: true,
        fechaVencimiento: '2030-12-31T23:59:59.000Z',
        usosMaximos: 5
      })

    expect(createRes.status).toBe(201)
    expect(createRes.body.cupon.codigo).toBe('VERANO10')

    const duplicateRes = await request(app)
      .post('/api/cupones')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        codigo: 'verano10',
        descripcion: 'Duplicado',
        porcentajeDescuento: 15,
        activo: true,
        fechaVencimiento: '2030-12-31T23:59:59.000Z',
        usosMaximos: 5
      })

    expect(duplicateRes.status).toBe(400)
    expect(duplicateRes.body.error).toMatch(/ya existe|duplicado/i)
  })

  test('POST /api/cupones/validar acepta un cupón activo y devuelve su detalle', async () => {
    const res = await request(app)
      .post('/api/cupones/validar')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ codigo: 'verano10' })

    expect(res.status).toBe(200)
    expect(res.body.cupon.codigo).toBe('VERANO10')
    expect(res.body.cupon.porcentajeDescuento).toBe(10)
  })

  test('POST /api/pedidos aplica el cupón y guarda subtotal/descuento/total', async () => {
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({
        items: [{ productoId: 1, cantidad: 1, precioUnitario: 100 }],
        cuponCodigo: 'VERANO10'
      })

    expect(res.status).toBe(201)
    expect(res.body.pedido.subtotal).toBe(100)
    expect(res.body.pedido.descuentoAplicado).toBe(10)
    expect(res.body.pedido.total).toBe(90)
  })

  test('No acepta un cupón expirado', async () => {
    // crear cupón expirado
    const createRes = await request(app)
      .post('/api/cupones')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        codigo: 'VENCIDO1',
        descripcion: 'Ya vencido',
        porcentajeDescuento: 20,
        activo: true,
        fechaVencimiento: '2000-01-01T00:00:00.000Z'
      })

    expect(createRes.status).toBe(201)

    const res = await request(app)
      .post('/api/cupones/validar')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ codigo: 'VENCIDO1' })

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/vencid|expir/i)
  })

  test('No acepta un cupón que alcanzó usos máximos y registra usosActuales', async () => {
    // crear cupón con 1 uso máximo
    const createRes = await request(app)
      .post('/api/cupones')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        codigo: 'UNUSO',
        descripcion: 'Uso único',
        porcentajeDescuento: 5,
        activo: true,
        usosMaximos: 1
      })

    expect(createRes.status).toBe(201)

    // primer uso: debe aplicarse en un pedido
    const first = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ items: [{ productoId: 1, cantidad: 1, precioUnitario: 50 }], cuponCodigo: 'UNUSO' })

    expect(first.status).toBe(201)
    // verificar que usosActuales incrementó
    const check = await request(app)
      .post('/api/cupones/validar')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ codigo: 'UNUSO' })

    expect(check.status).toBe(400)
    expect(check.body.error).toMatch(/usos|agotad/i)
  })
})
