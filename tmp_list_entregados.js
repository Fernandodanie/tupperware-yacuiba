const prisma = require('./src/config/database');

(async () => {
  const pedidos = await prisma.pedido.findMany({
    where: { estado: 'ENTREGADO' },
    orderBy: { creadoEn: 'asc' },
    include: { items: true }
  });

  console.log(JSON.stringify(pedidos.map((p) => ({
    id: p.id,
    total: Number(p.total),
    estado: p.estado,
    creadoEn: p.creadoEn.toISOString(),
    items: p.items.map((i) => ({
      productoId: i.productoId,
      nombre: i.productoNombre,
      cantidad: i.cantidad,
      subtotal: Number(i.subtotal)
    }))
  })), null, 2));

  await prisma.$disconnect();
})();
