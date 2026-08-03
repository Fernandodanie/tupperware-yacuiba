const prisma = require('../../config/database')

async function listarFaqsPublicas() {
  return prisma.pregunta.findMany({
    where: { visible: true },
    orderBy: [{ orden: 'asc' }, { createdAt: 'asc' }],
    select: {
      id: true,
      pregunta: true,
      respuesta: true,
      orden: true,
      visible: true,
      createdAt: true,
      updatedAt: true
    }
  })
}

async function listarFaqsAdmin() {
  return prisma.pregunta.findMany({
    orderBy: [{ orden: 'asc' }, { createdAt: 'asc' }]
  })
}

async function crearFaq(data) {
  return prisma.pregunta.create({ data })
}

async function actualizarFaq(id, data) {
  const existing = await prisma.pregunta.findUnique({ where: { id } })
  if (!existing) {
    const error = new Error('Pregunta frecuente no encontrada')
    error.code = 'NOT_FOUND'
    throw error
  }

  return prisma.pregunta.update({ where: { id }, data })
}

async function eliminarFaq(id) {
  const existing = await prisma.pregunta.findUnique({ where: { id } })
  if (!existing) {
    const error = new Error('Pregunta frecuente no encontrada')
    error.code = 'NOT_FOUND'
    throw error
  }

  return prisma.pregunta.delete({ where: { id } })
}

module.exports = { listarFaqsPublicas, listarFaqsAdmin, crearFaq, actualizarFaq, eliminarFaq }
