const bcrypt = require('bcryptjs')
const prisma = require('../src/config/database')

async function main() {
  try {
    // Eliminar registros previos para permitir re-ejecución sin errores
    await prisma.categoria.deleteMany()
    await prisma.usuario.deleteMany()

    const password = await bcrypt.hash('Admin123!', 10)

    // Crear usuario administrador
    await prisma.usuario.create({
      data: {
        nombre: 'Admin Tupperware',
        telefono: '0000000000',
        password,
        rol: 'ADMIN'
      }
    })

    // Crear categorías (createMany no disponible en este cliente, usar create)
    const categorias = ['Cocina', 'Almacenamiento']
    for (const nombre of categorias) {
      await prisma.categoria.create({ data: { nombre } })
    }

    console.log('Seed completado correctamente')
  } catch (err) {
    console.error(err)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
