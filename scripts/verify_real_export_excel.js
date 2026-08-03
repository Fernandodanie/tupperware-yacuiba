const fs = require('fs')
const path = require('path')
require('dotenv').config()
const request = require('supertest')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const prisma = require('../src/config/database')

async function main() {
  const admin = await prisma.usuario.findFirst({ where: { rol: 'ADMIN' } })
  const token = jwt.sign({ id: admin.id, nombre: admin.nombre, rol: 'ADMIN' }, process.env.JWT_SECRET, { expiresIn: '7d' })

  const res = await request(app)
    .get('/api/admin/reportes/ventas/exportar?formato=excel&desde=2026-01-01&hasta=2026-02-28')
    .set('Authorization', `Bearer ${token}`)
    .buffer(true)
    .parse((res, callback) => {
      res.setEncoding('binary')
      let data = ''
      res.on('data', (chunk) => { data += chunk })
      res.on('end', () => callback(null, Buffer.from(data, 'binary')))
    })

  fs.mkdirSync(path.join(__dirname, '..', 'exports'), { recursive: true })
  const buf = Buffer.isBuffer(res.body) ? res.body : Buffer.from(res.body)
  fs.writeFileSync(path.join(__dirname, '..', 'exports', 'verify-real-export.xlsx'), buf)
  console.log('status', res.status)
  console.log('content-type', res.headers['content-type'])
  console.log('bytes', buf.length)
}

main().catch((err) => { console.error(err); process.exit(1) }).finally(async () => { await prisma.$disconnect() })
