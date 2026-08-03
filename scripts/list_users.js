const prisma = require('../src/config/database')

async function main(){
  const users = await prisma.usuario.findMany({ select: { id:true, nombre:true, telefono:true, rol:true, creadoEn:true } })
  console.log('Usuarios:', users)
  await prisma.$disconnect()
}

main()
