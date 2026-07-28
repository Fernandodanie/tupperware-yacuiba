const prisma = require('../src/config/database')

async function main(){
  const productos = await prisma.producto.findMany({ where: { estado: 'ACTIVO' } })
  console.log('prisma productos count', productos.length)
  console.log(productos)
  const raw = await prisma.$queryRaw`SELECT id,nombre,estado,stock,precio,creadoPor FROM Producto`;
  console.log('raw query rows:', raw.length)
  console.log(raw)
  const dbList = await prisma.$queryRaw`PRAGMA database_list`;
  console.log('prisma database_list:', dbList)
  await prisma.$disconnect()
}
main().catch(e=>{ console.error(e); process.exit(1) })
