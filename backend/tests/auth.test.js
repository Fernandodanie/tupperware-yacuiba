// Load test env to point Prisma to test DB
require('dotenv').config({ path: '.env.test' })

const request = require('supertest')
const app = require('../src/app')
// Tests run using in-memory auth.service when NODE_ENV=test, so no DB copy needed

function unique() { return Date.now().toString().slice(-6) }

describe('Auth endpoints', () => {
  let phone
  let password
  let nombre

  test('POST /api/auth/registro - success', async () => {
    const u = unique()
    phone = '900' + u
    nombre = 'Test ' + u
    password = 'Pwd12345' + u

    const res = await request(app)
      .post('/api/auth/registro')
      .send({ nombre, telefono: phone, password })
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(200)
    expect(res.body).toHaveProperty('token')
    expect(res.body).toHaveProperty('usuario')
    expect(res.body.usuario).toHaveProperty('rol', 'CLIENTE')
  })

  test('POST /api/auth/registro - duplicate telefono', async () => {
    const res = await request(app)
      .post('/api/auth/registro')
      .send({ nombre: nombre, telefono: phone, password: password })
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(400)
    expect(res.body).toHaveProperty('error')
    expect(res.body.error.toLowerCase()).toMatch(/telefono|teléfono|registrad/)
  })

  test('POST /api/auth/cliente/login - success', async () => {
    const res = await request(app)
      .post('/api/auth/cliente/login')
      .send({ telefono: phone, password })
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(200)
    expect(res.body).toHaveProperty('token')
    expect(res.body.usuario).toHaveProperty('rol', 'CLIENTE')
  })

  test('POST /api/auth/cliente/login - invalid credentials', async () => {
    const res = await request(app)
      .post('/api/auth/cliente/login')
      .send({ telefono: '000000000000', password: 'wrong' })
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(401)
    expect(res.body).toHaveProperty('error')
  })

  test('POST /api/auth/logout - ok', async () => {
    const res = await request(app)
      .post('/api/auth/logout')
      .send({})
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(200)
    expect(res.body).toHaveProperty('mensaje')
  })
})
