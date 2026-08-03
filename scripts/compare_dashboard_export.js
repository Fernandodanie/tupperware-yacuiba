process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = 'file:./prisma/test.db'
process.env.JWT_SECRET = process.env.JWT_SECRET || 'test-secret-which-is-long-enough-32chars!'

require('dotenv').config({ path: '.env.test' })

const request = require('supertest')
const jwt = require('jsonwebtoken')
const app = require('../src/app')
const prisma = require('../src/config/database')
const { users } = require('../src/modules/auth/test-store')

async function main() {

  const adminPhone = `555782${Date.now().toString().slice(-4)}`
  const clientPhone = `555783${Date.now().toString().slice(-4)}`

  const adminUser = await prisma.usuario.create({ data: { nombre: 'Compare Admin', telefono: adminPhone, password: 'hashed-password', rol: 'ADMIN' } })
  const clienteUser = await prisma.usuario.create({ data: { nombre: 'Compare Cliente', telefono: clientPhone, password: 'hashed-password', rol: 'CLIENTE' } })

  users.set(adminUser.id, { id: adminUser.id, nombre: adminUser.nombre, telefono: adminUser.telefono, password: 'hashed-password', rol: 'ADMIN', creadoEn: new Date() })
  users.set(clienteUser.id, { id: clienteUser.id, nombre: clienteUser.nombre, telefono: clienteUser.telefono, password: 'hashed-password', rol: 'CLIENTE', creadoEn: new Date() })

  const adminToken = jwt.sign({ id: adminUser.id, nombre: adminUser.nombre, rol: 'ADMIN' }, process.env.JWT_SECRET, { expiresIn: '7d' })
  const clienteToken = jwt.sign({ id: clienteUser.id, nombre: clienteUser.nombre, rol: 'CLIENTE' }, process.env.JWT_SECRET, { expiresIn: '7d' })

  const categoria = await prisma.categoria.create({ data: { nombre: `Compare Cat ${Date.now()}` } })
  const producto = await prisma.producto.create({
    data: {
      nombre: 'Compare Product',
      descripcion: '',
      precio: 175,
      stock: 100,
      estado: 'ACTIVO',
      categoriaId: categoria.id,
      creadoPor: adminUser.id
    }
  })

  const created = []
  for (const total of [100, 150, 175]) {
    const res = await request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${clienteToken}`)
      .send({ items: [{ productoId: producto.id, cantidad: 1, precioUnitario: total }] })
    console.log('CREATE', res.status, JSON.stringify(res.body))
    created.push(res.body.pedido.id)
  }

  for (const id of created) {
    const estado1 = await request(app).patch(`/api/pedidos/${id}/estado`).set('Authorization', `Bearer ${adminToken}`).send({ estado: 'EN_PROCESO' })
    const estado2 = await request(app).patch(`/api/pedidos/${id}/estado`).set('Authorization', `Bearer ${adminToken}`).send({ estado: 'ENVIADO' })
    const estado3 = await request(app).patch(`/api/pedidos/${id}/estado`).set('Authorization', `Bearer ${adminToken}`).send({ estado: 'ENTREGADO' })
    console.log('STATE', id, estado1.status, estado2.status, estado3.status)
  }

  const today = new Date().toISOString().slice(0, 10)
  const res = await request(app).get(`/api/admin/reportes/ventas?desde=${today}&hasta=${today}`).set('Authorization', `Bearer ${adminToken}`)
  console.log('REPORT', JSON.stringify(res.body, null, 2))
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
