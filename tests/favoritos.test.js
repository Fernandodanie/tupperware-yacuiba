require('dotenv').config({ path: '.env.test' })
const request = require('supertest')
const app = require('../src/app')

describe('Favoritos API', () => {
  let token
  let userId

  beforeAll(async () => {
    const reg = await request(app)
      .post('/api/auth/registro')
      .send({ nombre: 'Fav User', telefono: '5551110001', password: 'TestPass123' })

    token = reg.body.token
    userId = reg.body.usuario.id
  })

  test('GET /api/favoritos devuelve lista vacía al inicio', async () => {
    const res = await request(app)
      .get('/api/favoritos')
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(200)
    expect(res.body.favoritos).toEqual([])
  })

  test('POST /api/favoritos agrega un producto', async () => {
    const res = await request(app)
      .post('/api/favoritos')
      .set('Authorization', `Bearer ${token}`)
      .send({ productoId: 1 })

    expect(res.status).toBe(201)
    expect(res.body.usuarioId).toBe(userId)
    expect(res.body.productoId).toBe(1)
  })

  test('POST /api/favoritos duplica devuelve 400', async () => {
    const res = await request(app)
      .post('/api/favoritos')
      .set('Authorization', `Bearer ${token}`)
      .send({ productoId: 1 })

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/favorito|ya está/i)
  })

  test('GET /api/favoritos lista el favorito agregado', async () => {
    const res = await request(app)
      .get('/api/favoritos')
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(200)
    expect(res.body.favoritos.length).toBe(1)
    expect(res.body.favoritos[0].productoId).toBe(1)
  })

  test('DELETE /api/favoritos/:productoId elimina el favorito', async () => {
    const res = await request(app)
      .delete('/api/favoritos/1')
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(200)
    expect(res.body.ok).toBe(true)
  })

  test('DELETE /api/favoritos/:productoId inexistente devuelve 404', async () => {
    const res = await request(app)
      .delete('/api/favoritos/999')
      .set('Authorization', `Bearer ${token}`)

    expect(res.status).toBe(404)
    expect(res.body.error).toMatch(/favorito/i)
  })
})
