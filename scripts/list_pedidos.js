const prisma = require('../src/config/database')

async function main() {
  const pedidos = await prisma.pedido.findMany({ orderBy: { id: 'asc' } })
  console.log('Total pedidos:', pedidos.length)
  pedidos.forEach(p => {
    console.log(`id=${p.id} subtotal=${p.subtotal} descuentoAplicado=${p.descuentoAplicado} total=${p.total}`)
  })
  await prisma.$disconnect()
}

main().catch(e => { console.error(e); process.exit(1) })
