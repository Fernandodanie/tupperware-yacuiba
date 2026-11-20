const bcrypt = require('bcryptjs')
const { validarClaveSeed } = require('../../../prisma/validar-clave-seed')
const COSTO_BCRYPT = 12

async function crearOActualizarAdmin({ prisma, telefono, clave, nombre = 'Administración Tupperware' }) {
  if (!/^\d{6,15}$/.test(telefono || '')) throw new Error('ADMIN_PHONE debe tener entre 6 y 15 dígitos')
  validarClaveSeed(clave)
  const actual = await prisma.usuario.findUnique({ where: { telefono } })
  if (actual && actual.rol !== 'ADMIN') {
    throw new Error('Ese teléfono ya pertenece a un cliente; operación rechazada')
  }
  const password = await bcrypt.hash(clave, COSTO_BCRYPT)
  // Solo la cuenta indicada cambia; nunca se alteran administradores ni clientes restantes.
  if (actual) {
    await prisma.usuario.update({ where: { id: actual.id }, data: { password } })
    return 'actualizado'
  }
  await prisma.usuario.create({ data: { nombre, telefono, password, rol: 'ADMIN' } })
  return 'creado'
}
module.exports = { crearOActualizarAdmin, COSTO_BCRYPT }
