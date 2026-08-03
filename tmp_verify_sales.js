const prisma = require('./src/config/database');

(async () => {
  const rows = await prisma.pedido.findMany({
    where: { estado: 'ENTREGADO' },
    orderBy: { creadoEn: 'asc' },
    include: { items: true }
  });

  console.log(JSON.stringify(rows.map(r => ({
    id: r.id,
    total: r.total,
    mes: new Date(r.creadoEn).toISOString().slice(0,7),
    items: r.items.map(i => ({ nombre: i.productoNombre, cantidad: i.cantidad, subtotal: i.subtotal }))
  })), null, 2));

  await prisma.$disconnect();
})();
