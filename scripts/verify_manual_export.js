const fs = require('fs')
const path = require('path')
const request = require('supertest')
const jwt = require('jsonwebtoken')
const ExcelJS = require('exceljs')
const app = require('../src/app')
const prisma = require('../src/config/database')
const { users } = require('../src/modules/auth/test-store')
const { buildExcelBuffer, buildPdfBuffer } = require('../src/modules/reportes/exporters')

async function main() {
  process.env.NODE_ENV = 'test'
  process.env.DATABASE_URL = 'file:./prisma/test.db'
  process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-which-is-long-enough-32chars!'

  const outputDir = path.join(__dirname, '..', 'exports')
  fs.mkdirSync(outputDir, { recursive: true })

  const adminPhone = `555779${Date.now().toString().slice(-4)}`
  const clientPhone = `555780${Date.now().toString().slice(-4)}`

  const adminUser = await prisma.usuario.create({
    data: { nombre: 'Manual Export Admin', telefono: adminPhone, password: 'hashed-password', rol: 'ADMIN' }
  })
  const clienteUser = await prisma.usuario.create({
    data: { nombre: 'Manual Export Cliente', telefono: clientPhone, password: 'hashed-password', rol: 'CLIENTE' }
  })

  users.set(adminUser.id, { id: adminUser.id, nombre: adminUser.nombre, telefono: adminUser.telefono, password: 'hashed-password', rol: 'ADMIN', creadoEn: new Date() })
  users.set(clienteUser.id, { id: clienteUser.id, nombre: clienteUser.nombre, telefono: clienteUser.telefono, password: 'hashed-password', rol: 'CLIENTE', creadoEn: new Date() })

  const adminToken = jwt.sign({ id: adminUser.id, nombre: adminUser.nombre, rol: 'ADMIN' }, process.env.JWT_SECRET, { expiresIn: '7d' })
  const clienteToken = jwt.sign({ id: clienteUser.id, nombre: clienteUser.nombre, rol: 'CLIENTE' }, process.env.JWT_SECRET, { expiresIn: '7d' })

  const categoria = await prisma.categoria.create({ data: { nombre: `Export Manual Cat ${Date.now()}` } })
  const producto = await prisma.producto.create({
    data: {
      nombre: 'Producto Export Manual',
      descripcion: 'Producto para verificación manual',
      precio: 175,
      stock: 100,
      estado: 'ACTIVO',
      categoriaId: categoria.id,
      creadoPor: adminUser.id
    }
  })

  const pedidos = [100, 150, 175]
  const createdOrderIds = []
  for (const total of pedidos) {
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ items: [{ productoId: producto.id, cantidad: 1, precioUnitario: total }] })

    createdOrderIds.push(res.body.pedido.id)
  }

  for (const id of createdOrderIds) {
    await request(app)
      .patch(`/api/pedidos/${id}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'EN_PROCESO' })

    await request(app)
      .patch(`/api/pedidos/${id}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'ENVIADO' })

    await request(app)
      .patch(`/api/pedidos/${id}/estado`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ estado: 'ENTREGADO' })
  }

  const pdfRes = await request(app)
    .get('/api/admin/reportes/ventas/exportar?formato=pdf&desde=2030-01-15&hasta=2030-01-15')
    .set('Authorization', `Bearer ${adminToken}`)

  const excelRes = await request(app)
    .get('/api/admin/reportes/ventas/exportar?formato=excel&desde=2030-01-15&hasta=2030-01-15')
    .set('Authorization', `Bearer ${adminToken}`)

  const pdfBuffer = Buffer.isBuffer(pdfRes.body) ? pdfRes.body : Buffer.from(pdfRes.text || pdfRes.body || '')
  const excelBuffer = Buffer.isBuffer(excelRes.body) ? excelRes.body : Buffer.from(excelRes.text || excelRes.body || '')

  fs.writeFileSync(path.join(outputDir, 'manual-test.pdf'), pdfBuffer)
  fs.writeFileSync(path.join(outputDir, 'manual-test.xlsx'), excelBuffer)

  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(excelBuffer)
  const worksheet = workbook.getWorksheet(1)
  const values = worksheet.getSheetValues().flat().filter(Boolean).join(' ')

  console.log(JSON.stringify({
    pdfContentType: pdfRes.headers['content-type'],
    excelContentType: excelRes.headers['content-type'],
    pdfBytes: pdfBuffer.length,
    excelBytes: excelBuffer.length,
    outputFiles: ['manual-test.pdf', 'manual-test.xlsx'],
    excelText: values,
    expected: { ventasTotales: '425.00', cantidadPedidos: '3', ticketPromedio: '141.67' }
  }, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
