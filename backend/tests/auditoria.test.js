process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret'

const path = require('path')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const request = require('supertest')
const { PrismaClient } = require('@prisma/client')
const app = require('../src/app')

const prisma = new PrismaClient()

async function createAdminUser() {
  const passwordHash = await bcrypt.hash('AdminPass123', 10)
  const admin = await prisma.usuario.create({
    data: {
      nombre: 'Audit Admin',
      telefono: `555000${Date.now().toString().slice(-4)}`,
      password: passwordHash,
      rol: 'ADMIN'
    }
  })

  const token = jwt.sign({ id: admin.id, nombre: admin.nombre, rol: admin.rol, tipo: 'admin' }, process.env.JWT_SECRET, { expiresIn: '7d' })
  return { admin, token }
}

describe('Auditoría de acceso admin', () => {
  let adminToken
  let adminId

  beforeAll(async () => {
    try {
      await prisma.logAuditoria.deleteMany({})
    } catch (error) {
      // Ignore cleanup errors on first run
    }
    const { admin, token } = await createAdminUser()
    adminToken = token
    adminId = admin.id
  })

  beforeEach(async () => {
    try {
      await prisma.logAuditoria.deleteMany({})
    } catch (error) {
      // Retry with a simple find/delete fallback on SQLite timeouts
      const rows = await prisma.logAuditoria.findMany({ select: { id: true } })
      for (const row of rows) {
        await prisma.logAuditoria.delete({ where: { id: row.id } })
      }
    }
  })

  afterAll(async () => {
    await prisma.$disconnect()
  })

  it('registra un log al crear un producto desde el panel admin', async () => {
    const imagePath = path.join(__dirname, '..', 'test_image.png')
    const categoriaNombre = `AuditCat-${Date.now()}`
    const categoria = await prisma.categoria.create({ data: { nombre: categoriaNombre } })

    const res = await request(app)
      .post('/api/productos')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('nombre', 'Producto de auditoría')
      .field('descripcion', 'Producto para test de auditoría')
      .field('precio', '123.45')
      .field('stock', '5')
      .field('estado', 'PUBLICADO')
      .field('categoriaId', String(categoria.id))
      .attach('fotos', imagePath)

    expect(res.status).toBe(201)

    const logs = await prisma.logAuditoria.findMany({ orderBy: { fechaHora: 'asc' } })
    expect(logs.some(log => log.accion === 'CREAR_PRODUCTO' && log.entidad === 'Producto')).toBe(true)
    expect(logs.some(log => log.usuarioId === adminId)).toBe(true)
  })

  it('registra un login fallido sin exponer datos sensibles', async () => {
    const res = await request(app)
      .post('/api/auth/admin/login')
      .send({ telefono: '0000000000', password: 'WrongPass123' })

    expect(res.status).toBe(401)

    const logs = await prisma.logAuditoria.findMany({ orderBy: { fechaHora: 'asc' } })
    expect(logs.some(log => log.accion === 'LOGIN_FALLIDO' && log.entidad === 'Usuario')).toBe(true)
    expect(logs.some(log => log.detalle && log.detalle.includes('incorrecta'))).toBe(true)
  })

  it('filtra los logs por tipo de acción y rango de fechas', async () => {
    await prisma.logAuditoria.create({ data: { usuarioId: adminId, accion: 'LOGIN_FALLIDO', entidad: 'Usuario', detalle: 'Credenciales incorrectas', fechaHora: new Date('2026-01-01T10:00:00.000Z') } })
    await prisma.logAuditoria.create({ data: { usuarioId: adminId, accion: 'CREAR_PRODUCTO', entidad: 'Producto', detalle: 'Producto creado', fechaHora: new Date('2026-01-02T10:00:00.000Z') } })
    await prisma.logAuditoria.create({ data: { usuarioId: adminId, accion: 'CREAR_PRODUCTO', entidad: 'Producto', detalle: 'Producto creado', fechaHora: new Date('2026-01-03T10:00:00.000Z') } })

    const resTipo = await request(app)
      .get('/api/admin/logs?tipoAccion=CREAR_PRODUCTO')
      .set('Authorization', `Bearer ${adminToken}`)

    expect(resTipo.status).toBe(200)
    expect(resTipo.body).toHaveLength(2)
    expect(resTipo.body.every(log => log.accion === 'CREAR_PRODUCTO')).toBe(true)

    const resRango = await request(app)
      .get('/api/admin/logs?desde=2026-01-02T00:00:00.000Z&hasta=2026-01-02T23:59:59.000Z')
      .set('Authorization', `Bearer ${adminToken}`)

    expect(resRango.status).toBe(200)
    expect(resRango.body).toHaveLength(1)
    expect(resRango.body[0].accion).toBe('CREAR_PRODUCTO')
  })

  it('registra edición y eliminación de productos con el usuario y entidad correctos', async () => {
    const categoria = await prisma.categoria.create({ data: { nombre: `AuditProd-${Date.now()}` } })
    const productoRes = await request(app)
      .post('/api/productos')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('nombre', 'Producto auditado')
      .field('descripcion', 'Para auditoría')
      .field('precio', '99.99')
      .field('stock', '3')
      .field('estado', 'PUBLICADO')
      .field('categoriaId', String(categoria.id))
      .attach('fotos', path.join(__dirname, '..', 'test_image.png'))

    expect(productoRes.status).toBe(201)
    const productoId = productoRes.body.producto.id

    const editRes = await request(app)
      .put(`/api/productos/${productoId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombre: 'Producto editado', descripcion: 'Editado para auditoría' })

    expect(editRes.status).toBe(200)

    const deleteRes = await request(app)
      .delete(`/api/productos/${productoId}`)
      .set('Authorization', `Bearer ${adminToken}`)

    expect(deleteRes.status).toBe(200)

    const logs = await prisma.logAuditoria.findMany({ orderBy: { fechaHora: 'asc' } })
    const editLog = logs.find(log => log.accion === 'EDITAR_PRODUCTO')
    const deleteLog = logs.find(log => log.accion === 'ELIMINAR_PRODUCTO')

    expect(editLog).toBeDefined()
    expect(editLog.usuarioId).toBe(adminId)
    expect(JSON.parse(editLog.metadata)).toMatchObject({ entidadId: productoId })

    expect(deleteLog).toBeDefined()
    expect(deleteLog.usuarioId).toBe(adminId)
    expect(JSON.parse(deleteLog.metadata)).toMatchObject({ entidadId: productoId })
  })

  it('no duplica el log de edición de producto al responder una sola vez', async () => {
    const categoria = await prisma.categoria.create({ data: { nombre: `AuditProdDup-${Date.now()}` } })
    const productoRes = await request(app)
      .post('/api/productos')
      .set('Authorization', `Bearer ${adminToken}`)
      .field('nombre', 'Producto duplicado')
      .field('descripcion', 'Para probar unicidad de auditoría')
      .field('precio', '50')
      .field('stock', '1')
      .field('estado', 'PUBLICADO')
      .field('categoriaId', String(categoria.id))
      .attach('fotos', path.join(__dirname, '..', 'test_image.png'))

    expect(productoRes.status).toBe(201)
    const productoId = productoRes.body.producto.id

    const editRes = await request(app)
      .put(`/api/productos/${productoId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ nombre: 'Producto editado una vez' })

    expect(editRes.status).toBe(200)

    const editLogs = await prisma.logAuditoria.findMany({ where: { accion: 'EDITAR_PRODUCTO' } })
    expect(editLogs).toHaveLength(1)
  })

  it('registra edición y eliminación de banners con el usuario y entidad correctos', async () => {
    const bannerRes = await request(app)
      .post('/api/banner')
      .set('Authorization', `Bearer ${adminToken}`)
      .attach('banner', path.join(__dirname, '..', 'test_image.png'))

    expect(bannerRes.status).toBe(201)
    const bannerId = bannerRes.body.banner.id

    const editRes = await request(app)
      .put(`/api/banner/${bannerId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ imagenUrl: '/uploads/banner/editado.png', activo: false })

    expect(editRes.status).toBe(200)

    const bannerEditado = await prisma.banner.findUnique({ where: { id: bannerId } })
    expect(bannerEditado.imagenUrl).toBe('/uploads/banner/editado.png')
    expect(bannerEditado.activo).toBe(false)

    const deleteRes = await request(app)
      .delete(`/api/banner/${bannerId}`)
      .set('Authorization', `Bearer ${adminToken}`)

    expect(deleteRes.status).toBe(200)

    const logs = await prisma.logAuditoria.findMany({ orderBy: { fechaHora: 'asc' } })
    const editLog = logs.find(log => log.accion === 'EDITAR_BANNER')
    const deleteLog = logs.find(log => log.accion === 'ELIMINAR_BANNER')

    expect(editLog).toBeDefined()
    expect(editLog.usuarioId).toBe(adminId)
    expect(JSON.parse(editLog.metadata)).toMatchObject({ entidadId: bannerId })

    expect(deleteLog).toBeDefined()
    expect(deleteLog.usuarioId).toBe(adminId)
    expect(JSON.parse(deleteLog.metadata)).toMatchObject({ entidadId: bannerId })
  })

  it('reordena banners de forma aislada sin mezclar la edición', async () => {
    const firstBanner = await prisma.banner.create({
      data: {
        imagenUrl: '/uploads/banner/uno.png',
        activo: true,
        orden: 0,
        subidoPor: adminId
      }
    })

    const secondBanner = await prisma.banner.create({
      data: {
        imagenUrl: '/uploads/banner/dos.png',
        activo: true,
        orden: 1,
        subidoPor: adminId
      }
    })

    const res = await request(app)
      .patch('/api/banner/reordenar')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ ids: [secondBanner.id, firstBanner.id] })

    expect(res.status).toBe(200)

    const firstUpdated = await prisma.banner.findUnique({ where: { id: firstBanner.id } })
    const secondUpdated = await prisma.banner.findUnique({ where: { id: secondBanner.id } })

    expect(firstUpdated.orden).toBe(1)
    expect(secondUpdated.orden).toBe(0)
  })

  it('registra edición y eliminación de cupones con el usuario y entidad correctos', async () => {
    const createRes = await request(app)
      .post('/api/cupones')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ codigo: `AUDIT${Date.now()}`, descripcion: 'Cupón para auditoría', porcentajeDescuento: 15, activo: true, usosMaximos: 5 })

    expect(createRes.status).toBe(201)
    const cuponId = createRes.body.cupon.id

    const editRes = await request(app)
      .put(`/api/cupones/${cuponId}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ descripcion: 'Cupón editado', porcentajeDescuento: 20, activo: true })

    expect(editRes.status).toBe(200)

    const deleteRes = await request(app)
      .delete(`/api/cupones/${cuponId}`)
      .set('Authorization', `Bearer ${adminToken}`)

    expect(deleteRes.status).toBe(200)

    const logs = await prisma.logAuditoria.findMany({ orderBy: { fechaHora: 'asc' } })
    const editLog = logs.find(log => log.accion === 'EDITAR_CUPON')
    const deleteLog = logs.find(log => log.accion === 'ELIMINAR_CUPON')

    expect(editLog).toBeDefined()
    expect(editLog.usuarioId).toBe(adminId)
    expect(JSON.parse(editLog.metadata)).toMatchObject({ entidadId: cuponId })

    expect(deleteLog).toBeDefined()
    expect(deleteLog.usuarioId).toBe(adminId)
    expect(JSON.parse(deleteLog.metadata)).toMatchObject({ entidadId: cuponId })
  })

  it('no guarda ni expone contraseñas ni tokens en los logs', async () => {
    const secret = 'super-secret-token-value'
    const res = await request(app)
      .post('/api/auth/admin/login')
      .send({ telefono: '0000000001', password: 'WrongPass123' })

    expect(res.status).toBe(401)

    const logs = await prisma.logAuditoria.findMany({})
    const serialized = JSON.stringify(logs)
    expect(serialized).not.toContain('WrongPass123')
    expect(serialized).not.toContain(secret)
    expect(serialized).not.toContain('token')
    expect(serialized).not.toContain('password')
  })
})
