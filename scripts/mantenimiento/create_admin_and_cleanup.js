const bcrypt = require('bcryptjs');
const prisma = require('../src/config/database');

async function main() {
  try {
    const adminPassword = process.env.ADMIN_PASSWORD
    if (!adminPassword) throw new Error('ADMIN_PASSWORD env var required to run this script')
    const adminPasswordHash = await bcrypt.hash(adminPassword, 10);

    const existingAdmin = await prisma.usuario.findUnique({
      where: { telefono: '0000000000' }
    });

    if (existingAdmin) {
      console.log('Admin already exists, updating password and name...');
      await prisma.usuario.update({
        where: { telefono: '0000000000' },
        data: {
          nombre: 'Admin Tupperware',
          password: adminPasswordHash,
          rol: 'ADMIN'
        }
      });
    } else {
      console.log('Creating admin 0000000000...');
      await prisma.usuario.create({
        data: {
          nombre: 'Admin Tupperware',
          telefono: '0000000000',
          password: adminPasswordHash,
          rol: 'ADMIN'
        }
      });
    }

    const pruebaUsers = await prisma.usuario.findMany({
      where: {
        OR: [
          { nombre: 'AdminTemp' },
          { nombre: 'ClientManual' }
        ]
      }
    });

    console.log('Found prueba users:', pruebaUsers.length);
    if (pruebaUsers.length > 0) {
      const ids = pruebaUsers.map(u => u.id);
      await prisma.usuario.deleteMany({ where: { id: { in: ids } } });
      console.log('Deleted prueba users:', ids);
    } else {
      console.log('No pruea users found to delete.');
    }

    const usuariosFinales = await prisma.usuario.findMany({
      select: { id: true, nombre: true, telefono: true, rol: true }
    });
    console.log('Usuarios finales:', JSON.stringify(usuariosFinales, null, 2));

    await prisma.$disconnect();
  } catch (error) {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  }
}

main();
