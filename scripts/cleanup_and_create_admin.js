const prisma = require('../src/config/database')
const bcrypt = require('bcryptjs')

async function reportCounts() {
  const models = [
    'Banner','Categoria','Producto','FotoProducto','Pedido','ItemPedido','Direccion','Favorito','Cupon','SobreNosotros','Pregunta','LogAuditoria','Usuario'
  ]
  const counts = {}
  for (const m of models) {
    try {
      counts[m] = await prisma[m].count()
    } catch (e) {
      counts[m] = 'ERR'
    }
  }
  return counts
}

async function main() {
  try {
    console.log('--- Pre-clean counts ---')
    const before = await reportCounts()
    console.log(before)

    // Deletion order to respect relations
    console.log('Deleting ItemPedido...')
    await prisma.itemPedido.deleteMany()
    console.log('Deleting Pedido...')
    await prisma.pedido.deleteMany()
    console.log('Deleting FotoProducto...')
    await prisma.fotoProducto.deleteMany()
    console.log('Deleting Favorito...')
    await prisma.favorito.deleteMany()
    console.log('Deleting Producto...')
    await prisma.producto.deleteMany()
    console.log('Deleting Categoria...')
    await prisma.categoria.deleteMany()
    console.log('Deleting Banner...')
    await prisma.banner.deleteMany()
    console.log('Deleting Cupon...')
    await prisma.cupon.deleteMany()
    console.log('Deleting SobreNosotros...')
    await prisma.sobreNosotros.deleteMany()
    console.log('Deleting Pregunta...')
    await prisma.pregunta.deleteMany()
    console.log('Deleting LogAuditoria...')
    await prisma.logAuditoria.deleteMany()
    console.log('Deleting Direccion...')
    await prisma.direccion.deleteMany()

    // Now usuarios
    console.log('Deleting all Usuario records...')
    await prisma.usuario.deleteMany()

    // Create admin user from env var
    const adminPass = process.env.ADMIN_PASSWORD
    if (!adminPass) {
      console.error('ADMIN_PASSWORD not provided in environment. Aborting before creating admin.')
      process.exit(2)
    }
    const hashed = await bcrypt.hash(adminPass, 10)
    const admin = await prisma.usuario.create({ data: { nombre: 'Admin Tupperware', telefono: '72424383', password: hashed, rol: 'ADMIN' } })
    console.log('Created admin id=', admin.id)

    console.log('--- Post-clean counts ---')
    const after = await reportCounts()
    console.log(after)

  } catch (err) {
    console.error('Error during cleanup:', err)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
