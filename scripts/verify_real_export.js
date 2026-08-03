const fs = require('fs')
const path = require('path')
require('dotenv').config()
const request = require('supertest')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const prisma = require('../src/config/database')

async function main() {
  const admin = await prisma.usuario.findFirst({ where: { rol: 'ADMIN' } })
  if (!admin) {
    throw new Error('No se encontró un usuario admin para generar el token')
  }

  const token = jwt.sign({ id: admin.id, nombre: admin.nombre, rol: 'ADMIN' }, process.env.JWT_SECRET, { expiresIn: '7d' })

  const desde = '2026-01-01'
  const hasta = '2026-02-28'

  const orders = await prisma.pedido.findMany({
    where: { estado: 'ENTREGADO' },
    select: {
      id: true,
      total: true,
      creadoEn: true,
      nombreCliente: true,
      items: { select: { productoNombre: true, cantidad: true, subtotal: true } }
    },
    orderBy: { id: 'asc' }
  })

  console.log('Pedidos entregados reales en la base:')
  console.log(JSON.stringify(orders, null, 2))

  const reportRes = await request(app)
    .get(`/api/admin/reportes/ventas?desde=${desde}&hasta=${hasta}`)
    .set('Authorization', `Bearer ${token}`)

  console.log('Reporte JSON status:', reportRes.status)
  console.log('Reporte JSON resumen:', JSON.stringify({
    ventasTotales: reportRes.body.ventasTotales,
    cantidadPedidos: reportRes.body.cantidadPedidos,
    ticketPromedio: reportRes.body.ticketPromedio,
    detalleIds: (reportRes.body.detallePedidos || []).map((p) => p.id)
  }, null, 2))

  const pdfRes = await request(app)
    .get(`/api/admin/reportes/ventas/exportar?formato=pdf&desde=${desde}&hasta=${hasta}`)
    .set('Authorization', `Bearer ${token}`)

  fs.mkdirSync(path.join(__dirname, '..', 'exports'), { recursive: true })
  const pdfPath = path.join(__dirname, '..', 'exports', 'verify-real-export.pdf')
  fs.writeFileSync(pdfPath, pdfRes.body)
  console.log('PDF status:', pdfRes.status, 'path:', pdfPath, 'bytes:', pdfRes.body.length)
  console.log('PDF text preview:')
  console.log(extractText(pdfRes.body))

  const excelRes = await request(app)
    .get(`/api/admin/reportes/ventas/exportar?formato=excel&desde=${desde}&hasta=${hasta}`)
    .set('Authorization', `Bearer ${token}`)

  const excelPath = path.join(__dirname, '..', 'exports', 'verify-real-export.xlsx')
  fs.writeFileSync(excelPath, excelRes.body)
  console.log('Excel status:', excelRes.status, 'path:', excelPath, 'bytes:', excelRes.body.length)
}

function extractText(buffer) {
  const bytes = Buffer.isBuffer(buffer) ? buffer : Buffer.from(buffer)
  const chars = []
  for (const byte of bytes) {
    if ((byte >= 32 && byte <= 126) || byte === 9 || byte === 10 || byte === 13) {
      chars.push(String.fromCharCode(byte))
    }
  }
  return chars.join('').slice(0, 4000)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
}).finally(async () => {
  await prisma.$disconnect()
})
