const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
(async () => {
  await prisma.$connect();
  const count = await prisma.pedido.count();
  console.log('pedidos', count);
  const pedidos = await prisma.pedido.findMany({
    take: 5,
    orderBy: { id: 'asc' },
    select: { id: true, total: true, creadoEn: true, actualizadoEn: true }
  });
  console.log(JSON.stringify(pedidos, null, 2));
  await prisma.$disconnect();
})().catch(err => {
  console.error(err);
  process.exit(1);
});
