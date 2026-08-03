const prisma = require('../src/config/database')

async function main() {
  try {
    const res = await prisma.$queryRaw`PRAGMA database_list`;
    console.log('PRAGMA database_list result:', res);
  } catch (e) {
    console.error('Error running PRAGMA:', e);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
}

main();
