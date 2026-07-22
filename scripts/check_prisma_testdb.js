process.env.DATABASE_URL = 'file:./prisma/test.db'
const prisma = require('../src/config/database')

async function main() {
  try {
    const u = await prisma.usuario.findMany({ take: 5 })
    console.log('Prisma sees usuarios:', u.length)
  } catch (e) {
    console.error('PRISMA ERROR', e)
  } finally {
    await prisma.$disconnect()
  }
}

main()
