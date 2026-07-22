const prisma = require('../src/config/database')

async function main() {
  const phones = await prisma.usuario.findMany({ where: { telefono: { startsWith: '900' } } })
  const phones2 = await prisma.usuario.findMany({ where: { telefono: { startsWith: '999' } } })
  console.log('Found', phones.length, 'users starting 900 and', phones2.length, 'starting 999')
  const ids = phones.map(p => p.id).concat(phones2.map(p => p.id))
  if (ids.length === 0) {
    console.log('No test users to delete')
    await prisma.$disconnect()
    return
  }
  await prisma.usuario.deleteMany({ where: { id: { in: ids } } })
  console.log('Deleted users', ids)
  await prisma.$disconnect()
}

main().catch(e => { console.error(e); process.exit(1) })
