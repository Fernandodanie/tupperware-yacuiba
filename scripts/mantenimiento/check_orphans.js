const prisma = require('../../src/config/database');

async function main() {
  try {
    const orphanedPedidosUsuario = await prisma.$queryRaw`
      SELECT COUNT(*) AS count
      FROM Pedido p
      LEFT JOIN Usuario u ON p.usuarioId = u.id
      WHERE u.id IS NULL
    `;

    const orphanedPedidosDireccion = await prisma.$queryRaw`
      SELECT COUNT(*) AS count
      FROM Pedido p
      LEFT JOIN Direccion d ON p.direccionId = d.id
      WHERE p.direccionId IS NOT NULL AND d.id IS NULL
    `;

    const orphanedDirecciones = await prisma.$queryRaw`
      SELECT COUNT(*) AS count
      FROM Direccion d
      LEFT JOIN Usuario u ON d.usuarioId = u.id
      WHERE u.id IS NULL
    `;

    const orphanedFavoritosUsuario = await prisma.$queryRaw`
      SELECT COUNT(*) AS count
      FROM Favorito f
      LEFT JOIN Usuario u ON f.usuarioId = u.id
      WHERE u.id IS NULL
    `;

    const orphanedFavoritosProducto = await prisma.$queryRaw`
      SELECT COUNT(*) AS count
      FROM Favorito f
      LEFT JOIN Producto p ON f.productoId = p.id
      WHERE p.id IS NULL
    `;

    console.log('Orphan counts:');
    console.log('  Pedidos sin usuario:', orphanedPedidosUsuario[0].count);
    console.log('  Pedidos con direccionId inválida:', orphanedPedidosDireccion[0].count);
    console.log('  Direcciones sin usuario:', orphanedDirecciones[0].count);
    console.log('  Favoritos sin usuario:', orphanedFavoritosUsuario[0].count);
    console.log('  Favoritos sin producto:', orphanedFavoritosProducto[0].count);

    await prisma.$disconnect();
  } catch (error) {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

main();
