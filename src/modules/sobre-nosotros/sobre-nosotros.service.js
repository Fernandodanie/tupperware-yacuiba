const prisma = require('../../config/database')

const SOBRE_NOSOTROS_ID = 1

async function obtenerSobreNosotros() {
  const registro = await prisma.sobreNosotros.findUnique({ where: { id: SOBRE_NOSOTROS_ID } })

  if (!registro) {
    return {
      id: SOBRE_NOSOTROS_ID,
      texto: '',
      imagenUrl: null,
      actualizadoEn: new Date()
    }
  }

  return registro
}

async function crearRegistroPorDefecto() {
  return prisma.sobreNosotros.create({
    data: {
      id: SOBRE_NOSOTROS_ID,
      texto: 'TupperWare Yacuiba nació para acercar productos originales y de calidad a los hogares de Yacuiba, ofreciendo asesoramiento cercano, confianza y una experiencia de compra simple y personalizada.',
      imagenUrl: null,
      actualizadoEn: new Date()
    }
  })
}

async function actualizarSobreNosotros({ texto, imagenUrl }) {
  const existente = await prisma.sobreNosotros.findUnique({ where: { id: SOBRE_NOSOTROS_ID } })

  if (!existente) {
    await crearRegistroPorDefecto()
  }

  return prisma.sobreNosotros.update({
    where: { id: SOBRE_NOSOTROS_ID },
    data: {
      texto: texto ?? existente?.texto ?? '',
      imagenUrl: imagenUrl ?? existente?.imagenUrl ?? null,
      actualizadoEn: new Date()
    }
  })
}

module.exports = { obtenerSobreNosotros, actualizarSobreNosotros }
