const bcrypt = require('bcryptjs')
const prisma = require('../src/config/database')

async function main() {
  try {
    const adminPassword = process.env.ADMIN_PASSWORD
    if (!adminPassword) {
      console.error('ADMIN_PASSWORD environment variable is required.')
      process.exit(2)
    }

    const hashedPassword = await bcrypt.hash(adminPassword, 10)
    const telefono = '72424383'

    const admin = await prisma.usuario.upsert({
      where: { telefono },
      update: {
        nombre: 'Admin Tupperware',
        password: hashedPassword,
        rol: 'ADMIN'
      },
      create: {
        nombre: 'Admin Tupperware',
        telefono,
        password: hashedPassword,
        rol: 'ADMIN'
      }
    })

    console.log('Admin user created/updated successfully:')
    console.log(JSON.stringify({ id: admin.id, nombre: admin.nombre, telefono: admin.telefono, rol: admin.rol }, null, 2))

    const confirmedAdmin = await prisma.usuario.findUnique({
      where: { telefono },
      select: { id: true, nombre: true, telefono: true, rol: true }
    })

    if (!confirmedAdmin) {
      throw new Error('Admin user was not found after creation.')
    }

    if (confirmedAdmin.rol !== 'ADMIN') {
      throw new Error(`Admin user role is not ADMIN: ${confirmedAdmin.rol}`)
    }

    console.log('Confirmed admin user exists with rol=ADMIN.')
  } catch (error) {
    console.error('Error creating admin:', error)
    process.exit(1)
  } finally {
    await prisma.$disconnect()
  }
}

main()
