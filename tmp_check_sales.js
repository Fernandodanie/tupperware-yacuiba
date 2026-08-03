const prisma = require('./src/config/database');

(async () => {
  try {
    const byState = await prisma.pedido.groupBy({
      by: ['estado'],
      _count: { _all: true },
      _sum: { total: true }
    });

    const entregados = await prisma.pedido.findMany({
      where: { estado: 'ENTREGADO' },
      orderBy: { id: 'asc' }
    });

    const top = await prisma.itemPedido.groupBy({
      by: ['productoNombre'],
      _sum: { cantidad: true },
      where: { pedido: { estado: 'ENTREGADO' } },
      orderBy: [{ _sum: { cantidad: 'desc' } }, { productoNombre: 'asc' }]
    });

    const result = {
      byState,
      entregadosCount: entregados.length,
      entregadosTotal: entregados.reduce((sum, p) => sum + Number(p.total || 0), 0),
      top: top.map((item) => ({ nombre: item.productoNombre, unidades: Number(item._sum.cantidad || 0) }))
    };

    console.log(JSON.stringify(result, null, 2));
  } catch (err) {
    console.error(err);
    process.exit(1);
  } finally {
    await prisma.$disconnect();
  }
})();
