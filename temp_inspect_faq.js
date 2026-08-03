const { PrismaClient } = require('@prisma/client')

async function main() {
  const prisma = new PrismaClient()
  const all = await prisma.pregunta.findMany({ orderBy: [{ orden: 'asc' }, { createdAt: 'asc' }] })
  console.log(JSON.stringify(all, null, 2))
  await prisma.$disconnect()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
