// Load test env to point Prisma to test DB
require('dotenv').config({ path: '.env.test' })

const request = require('supertest')
const app = require('../src/app')
// Tests run using in-memory auth.service when NODE_ENV=test, so no DB copy needed

function unique() { return Date.now().toString().slice(-6) }

describe('Usuarios endpoints', () => {
  let phone
  let password
  let nombre
  let token

  test('Setup: create test user via registration', async () => {
    const u = unique()
    phone = '950' + u
    nombre = 'Perfil Test ' + u
    password = 'Pwd12345' + u

    const res = await request(app)
      .post('/api/auth/registro')
      .send({ nombre, telefono: phone, password })
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(200)
    expect(res.body).toHaveProperty('token')
    token = res.body.token
  })

  test('GET /api/usuarios/me - success with valid token', async () => {
    const res = await request(app)
      .get('/api/usuarios/me')
      .set('Authorization', `Bearer ${token}`)
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(200)
    expect(res.body).toHaveProperty('id')
    expect(res.body).toHaveProperty('nombre', nombre)
    expect(res.body).toHaveProperty('telefono', phone)
    expect(res.body).toHaveProperty('rol', 'CLIENTE')
    expect(res.body).toHaveProperty('creadoEn')
    expect(res.body).not.toHaveProperty('password')
  })

  test('GET /api/usuarios/me - unauthorized without token', async () => {
    const res = await request(app)
      .get('/api/usuarios/me')
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(401)
    expect(res.body).toHaveProperty('error')
    expect(res.body.error.toLowerCase()).toMatch(/token|requerido/)
  })

  test('GET /api/usuarios/me - unauthorized with invalid token', async () => {
    const res = await request(app)
      .get('/api/usuarios/me')
      .set('Authorization', 'Bearer invalid.token.here')
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(401)
    expect(res.body).toHaveProperty('error')
    expect(res.body.error.toLowerCase()).toMatch(/token|inválido|expirado/)
  })

  test('PUT /api/usuarios/me - update nombre only', async () => {
    const nuevoNombre = 'Nombre Actualizado ' + unique()
    const res = await request(app)
      .put('/api/usuarios/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: nuevoNombre })
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(200)
    expect(res.body).toHaveProperty('nombre', nuevoNombre)
    expect(res.body).toHaveProperty('telefono', phone)
    expect(res.body).not.toHaveProperty('password')
    nombre = nuevoNombre
  })

  test('PUT /api/usuarios/me - update telefono only', async () => {
    const nuevoTelefono = '970' + unique()
    const res = await request(app)
      .put('/api/usuarios/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ telefono: nuevoTelefono })
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(200)
    expect(res.body).toHaveProperty('nombre', nombre)
    expect(res.body).toHaveProperty('telefono', nuevoTelefono)
    expect(res.body).not.toHaveProperty('password')
    phone = nuevoTelefono
  })

  test('PUT /api/usuarios/me - update both nombre and telefono', async () => {
    const nuevoNombre = 'Nombre Final ' + unique()
    const nuevoTelefono = '980' + unique()
    const res = await request(app)
      .put('/api/usuarios/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: nuevoNombre, telefono: nuevoTelefono })
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(200)
    expect(res.body).toHaveProperty('nombre', nuevoNombre)
    expect(res.body).toHaveProperty('telefono', nuevoTelefono)
    expect(res.body).not.toHaveProperty('password')
    nombre = nuevoNombre
    phone = nuevoTelefono
  })

  test('PUT /api/usuarios/me - duplicate telefono', async () => {
    const u = unique()
    const phone2 = '960' + u
    const nombre2 = 'Test 2 ' + u
    const password2 = 'Pwd12345' + u

    const res2 = await request(app)
      .post('/api/auth/registro')
      .send({ nombre: nombre2, telefono: phone2, password: password2 })
      .set('Accept', 'application/json')

    expect(res2.statusCode).toBe(200)
    const token2 = res2.body.token

    const res = await request(app)
      .put('/api/usuarios/me')
      .set('Authorization', `Bearer ${token2}`)
      .send({ telefono: phone })
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(400)
    expect(res.body).toHaveProperty('error')
    expect(res.body.error.toLowerCase()).toMatch(/teléfono|telefono|en uso/)
  })

  test('PUT /api/usuarios/me - unauthorized without token', async () => {
    const res = await request(app)
      .put('/api/usuarios/me')
      .send({ nombre: 'Algo' })
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(401)
    expect(res.body).toHaveProperty('error')
    expect(res.body.error.toLowerCase()).toMatch(/token|requerido/)
  })

  test('PUT /api/usuarios/me - no changes provided', async () => {
    const res = await request(app)
      .put('/api/usuarios/me')
      .set('Authorization', `Bearer ${token}`)
      .send({})
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(400)
    expect(res.body).toHaveProperty('error')
    expect(res.body.error.toLowerCase()).toMatch(/al menos|campo/)
  })

  test('PUT /api/usuarios/me - invalid telefono format', async () => {
    const res = await request(app)
      .put('/api/usuarios/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ telefono: 'abc' })
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(400)
    expect(res.body).toHaveProperty('error')
    expect(res.body.error.toLowerCase()).toMatch(/teléfono|telefono|inválido/)
  })

  test('PUT /api/usuarios/me - empty nombre is rejected', async () => {
    const res = await request(app)
      .put('/api/usuarios/me')
      .set('Authorization', `Bearer ${token}`)
      .send({ nombre: '' })
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(400)
    expect(res.body).toHaveProperty('error')
  })

  test('GET /api/usuarios/me - verify profile after updates', async () => {
    const res = await request(app)
      .get('/api/usuarios/me')
      .set('Authorization', `Bearer ${token}`)
      .set('Accept', 'application/json')

    expect(res.statusCode).toBe(200)
    expect(res.body).toHaveProperty('nombre', nombre)
    expect(res.body).toHaveProperty('telefono', phone)
    expect(res.body).not.toHaveProperty('password')
  })
})
