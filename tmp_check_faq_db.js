process.env.NODE_ENV = 'test'
process.env.DATABASE_URL = 'file:./prisma/test.db'
const prisma = require('./src/config/database')

async function main() {
  try {
    const rows = await prisma.$queryRawUnsafe("SELECT name FROM sqlite_master WHERE type='table' ORDER BY name")
    console.log(JSON.stringify(rows, null, 2))
  } catch (error) {
    console.error(error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
