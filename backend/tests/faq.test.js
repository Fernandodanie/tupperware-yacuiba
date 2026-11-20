process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-which-is-long-enough-32chars!'
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL

const request = require('supertest')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const prisma = require('../src/config/database')

describe('FAQ', () => {
  let adminToken
  let clienteToken

  beforeEach(async () => {
    await prisma.pregunta.deleteMany()
    await prisma.pregunta.create({
      data: {
        pregunta: 'Pregunta visible',
        respuesta: 'Respuesta visible',
        orden: 1,
        visible: true
      }
    })
    await prisma.pregunta.create({
      data: {
        pregunta: 'Pregunta oculta',
        respuesta: 'Respuesta oculta',
        orden: 2,
        visible: false
      }
    })

    adminToken = jwt.sign({ id: 1, nombre: 'Admin', rol: 'ADMIN', tipo: 'admin' }, process.env.JWT_SECRET, { expiresIn: '7d' })
    clienteToken = jwt.sign({ id: 2, nombre: 'Cliente', rol: 'CLIENTE', tipo: 'cliente' }, process.env.CLIENTE_JWT_SECRET, { expiresIn: '7d' })
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it('devuelve solo las preguntas visibles ordenadas por orden', async () => {
    const res = await request(app).get('/api/faq')

    expect(res.status).toBe(200)
    expect(res.body).toHaveLength(1)
    expect(res.body[0].pregunta).toBe('Pregunta visible')
    expect(res.body[0].respuesta).toBe('Respuesta visible')
  })

  it('permite crear una pregunta nueva como administrador', async () => {
    const res = await request(app)
      .post('/api/faq')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pregunta: 'Nueva pregunta', respuesta: 'Nueva respuesta', orden: 3, visible: true })

    expect(res.status).toBe(201)
    expect(res.body.pregunta).toBe('Nueva pregunta')
    expect(res.body.visible).toBe(true)
  })

  it('permite editar y eliminar preguntas como administrador', async () => {
    const created = await request(app)
      .post('/api/faq')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pregunta: 'Para editar', respuesta: 'Respuesta original', orden: 4, visible: true })

    const edit = await request(app)
      .put(`/api/faq/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ pregunta: 'Editada', respuesta: 'Respuesta nueva', visible: false })

    expect(edit.status).toBe(200)
    expect(edit.body.pregunta).toBe('Editada')
    expect(edit.body.visible).toBe(false)

    const removed = await request(app)
      .delete(`/api/faq/${created.body.id}`)
      .set('Authorization', `Bearer ${adminToken}`)

    expect(removed.status).toBe(200)
    expect(removed.body.mensaje).toContain('eliminada')
  })

  it('rechaza crear y editar preguntas si el usuario no es admin', async () => {
    const resCreate = await request(app)
      .post('/api/faq')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ pregunta: 'No debería', respuesta: 'No debería', orden: 1, visible: true })

    expect(resCreate.status).toBe(403)

    const existing = await prisma.pregunta.findFirst({ where: { pregunta: 'Pregunta visible' } })
    const resEdit = await request(app)
      .put(`/api/faq/${existing.id}`)
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ pregunta: 'No debería editar' })

    expect(resEdit.status).toBe(403)
  })
})
