const prisma = require('../src/config/database')

async function main() {
  const ids = [3,7,11]
  for (const id of ids) {
    const pedido = await prisma.pedido.findUnique({ where: { id } })
    console.log(`Pedido ${id}:`, pedido ? { subtotal: pedido.subtotal, descuentoAplicado: pedido.descuentoAplicado, total: pedido.total } : 'NO ENCONTRADO')
  }
  await prisma.$disconnect()
}

main().catch(e => { console.error(e); process.exit(1) })
