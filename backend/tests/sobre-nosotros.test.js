require('dotenv').config({ path: '.env.test' })
process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-which-is-long-enough-32chars!'

const request = require('supertest')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const prisma = require('../src/config/database')

describe('Sobre Nosotros', () => {
  let adminToken
  let clienteToken

  beforeEach(async () => {
    await prisma.sobreNosotros.deleteMany()
    await prisma.sobreNosotros.create({
      data: {
        id: 1,
        texto: 'Texto inicial de prueba',
        imagenUrl: null,
        actualizadoEn: new Date()
      }
    })

    adminToken = jwt.sign({ id: 1, nombre: 'Admin', rol: 'ADMIN', tipo: 'admin' }, process.env.JWT_SECRET, { expiresIn: '7d' })
    clienteToken = jwt.sign({ id: 2, nombre: 'Cliente', rol: 'CLIENTE', tipo: 'cliente' }, process.env.CLIENTE_JWT_SECRET, { expiresIn: '7d' })
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it('devuelve contenido público y permite actualizarlo como admin', async () => {
    const resPublico = await request(app).get('/api/sobre-nosotros')
    expect(resPublico.status).toBe(200)
    expect(resPublico.body.texto).toBe('Texto inicial de prueba')

    const resUpdate = await request(app)
      .put('/api/sobre-nosotros')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ texto: 'Texto actualizado de prueba' })

    expect(resUpdate.status).toBe(200)
    expect(resUpdate.body.contenido.texto).toBe('Texto actualizado de prueba')
  })

  it('actualiza el contenido con una nueva imagen y lo devuelve en la respuesta', async () => {
    const resUpdate = await request(app)
      .put('/api/sobre-nosotros')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('texto', 'Texto con imagen nueva')
      .attach('imagen', Buffer.from('fake-image-data'), {
        filename: 'test.png',
        contentType: 'image/png'
      })

    expect(resUpdate.status).toBe(200)
    expect(resUpdate.body.contenido.texto).toBe('Texto con imagen nueva')
    expect(resUpdate.body.contenido.imagenUrl).toMatch(/\/uploads\/sobre-nosotros\//)
  })

  it('rechaza la actualización si el usuario no es admin', async () => {
    const resUpdate = await request(app)
      .put('/api/sobre-nosotros')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ texto: 'No debería guardarse' })

    expect(resUpdate.status).toBe(403)

    const resPublico = await request(app).get('/api/sobre-nosotros')
    expect(resPublico.body.texto).toBe('Texto inicial de prueba')
  })
})
