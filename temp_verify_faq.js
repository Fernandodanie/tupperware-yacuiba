const { PrismaClient } = require('@prisma/client')

async function main() {
  const prisma = new PrismaClient()
  await prisma.pregunta.deleteMany({})
  await prisma.pregunta.create({
    data: {
      pregunta: '¿Cuánto tarda el envío?',
      respuesta: 'El envío se coordina en 24 a 48 horas.',
      orden: 1,
      visible: true,
    },
  })
  await prisma.pregunta.create({
    data: {
      pregunta: '¿Se puede pagar contra entrega?',
      respuesta: 'Sí, aceptamos pago contra entrega en zonas habilitadas.',
      orden: 2,
      visible: true,
    },
  })
  await prisma.pregunta.create({
    data: {
      pregunta: '¿Ofrecen muestras?',
      respuesta: 'Las muestras están disponibles por pedido especial.',
      orden: 3,
      visible: false,
    },
  })

  const all = await prisma.pregunta.findMany({ orderBy: [{ orden: 'asc' }, { createdAt: 'asc' }] })
  console.log('DB_ROWS')
  console.log(JSON.stringify(all, null, 2))

  const res = await fetch('http://localhost:3000/api/faq')
  const json = await res.json()
  console.log('API_FAQ')
  console.log(JSON.stringify(json, null, 2))

  await prisma.$disconnect()
}

main().catch((err) => {
  console.error(err)
  process.exit(1)
})
