const bcrypt = require('bcryptjs')
const prisma = require('../src/config/database')
require('../src/config/env')
const { validarClaveSeed } = require('./validar-clave-seed')

async function main() {
  // Validar antes de escribir categorías o usuarios: evitar cambios parciales.
  const telefono = process.env.SEED_ADMIN_PHONE
  const clave = process.env.SEED_ADMIN_PASSWORD
  if (telefono || clave) {
    if (!telefono || !clave) {
      throw new Error('Se deben configurar ambas variables SEED_ADMIN_PHONE y SEED_ADMIN_PASSWORD')
    }
    validarClaveSeed(clave)
  }

  // Este seed nunca borra registros. Las 7 categorías oficiales del catálogo:
  const categoriasOficiales = [
    'Botellas y termos',
    'Cocina y microondas',
    'Conservación y herméticos',
    'Ecológicos y reutilizables',
    'Loncheras y viandas',
    'Mesa y bebidas',
    'Organización y accesorios'
  ]
  for (const nombre of categoriasOficiales) {
    await prisma.categoria.upsert({ where: { nombre }, update: {}, create: { nombre } })
  }

  // Inicializar preguntas frecuentes (FAQ) institucionales si la tabla está vacía
  const countFaqs = await prisma.pregunta.count()
  if (countFaqs === 0) {
    const faqs = [
      { orden: 1, visible: true, pregunta: '¿Cómo realizar un pedido en la tienda?', respuesta: 'Explora nuestro catálogo en línea, añade los recipientes deseados a tu carrito y confirma tu pedido con tus datos de contacto y entrega.' },
      { orden: 2, visible: true, pregunta: '¿Cuáles son los métodos de pago aceptados?', respuesta: 'Aceptamos transferencias bancarias directas, pago por código QR y pago en efectivo contra entrega en la ciudad de Yacuiba.' },
      { orden: 3, visible: true, pregunta: '¿Cuál es el tiempo y cobertura de entrega en Yacuiba?', respuesta: 'Entregamos en toda el área urbana de Yacuiba en un plazo habitual de 24 a 48 horas hábiles tras la confirmación de tu pedido.' },
      { orden: 4, visible: true, pregunta: '¿Puedo retirar mi pedido personalmente?', respuesta: 'Sí, puedes seleccionar la opción de retiro presencial en nuestro punto de entrega céntrico acordando la hora previamente.' },
      { orden: 5, visible: true, pregunta: '¿Cómo hago el seguimiento de mi pedido?', respuesta: 'Puedes consultar el estado en tiempo real ingresando a la sección "Mis Pedidos" desde tu cuenta de cliente o mediante nuestro canal de WhatsApp.' },
      { orden: 6, visible: true, persona: '¿Los productos Tupperware cuentan con garantía?', respuesta: 'Todos nuestros recipientes son 100% originales Tupperware y cuentan con respaldo oficial de fábrica ante defectos de fabricación.' },
      { orden: 7, visible: true, pregunta: '¿Cómo debo cuidar y limpiar mis productos Tupperware?', respuesta: 'Lávalos con esponjas suaves y jabón neutro. Evita limpiadores abrasivos y verifica las indicaciones de cada línea para uso en microondas o lavavajillas.' },
      { orden: 8, visible: true, pregunta: '¿Puedo modificar o cancelar mi pedido una vez confirmado?', respuesta: 'Puedes solicitar modificaciones o cancelaciones siempre y cuando el pedido se encuentre en estado NUEVO antes de iniciar su despacho.' },
      { orden: 9, visible: true, pregunta: '¿Tienen atención directa por WhatsApp?', respuesta: 'Sí, dispones del botón directo de WhatsApp en la esquina inferior de la pantalla para consultar dudas, disponibilidad y coordinar detalles.' },
      { orden: 10, visible: true, pregunta: '¿Qué pasa si un producto aparece sin stock?', respuesta: 'Si un producto se encuentra agotado, puedes contactarnos para anotarlo en nuestra lista de reposición de la siguiente campaña.' }
    ]
    for (const item of faqs) {
      if (item.persona) { item.pregunta = item.persona; delete item.persona; }
      await prisma.pregunta.create({ data: item })
    }
  }

  if (!telefono) {
    console.log('Categorías verificadas. Administrador omitido: faltan variables de inicialización.')
    return
  }
  const existente = await prisma.usuario.findUnique({ where: { telefono } })
  if (existente && existente.rol !== 'ADMIN') {
    throw new Error('El teléfono de seed ya corresponde a una cuenta no administrativa; no se modificó')
  }
  if (existente) {
    console.log('Seed idempotente: administrador y categorías existentes conservados.')
    return
  }
  const password = await bcrypt.hash(clave, 12)
  await prisma.usuario.create({
    data: { nombre: 'Administración Tupperware', telefono, password, rol: 'ADMIN' }
  })
  // Cargar catálogo comercial de 54 productos y fotos de demostración
  try {
    const catalogoLoader = require('../scripts/cargar-catalogo-demo')
    const rCat = await catalogoLoader.ejecutar(prisma)
    console.log(`Catálogo demo verificado: ${rCat.totalProductos} productos (${rCat.productosNuevos} nuevos, ${rCat.productosActualizados} actualizados, ${rCat.fotosVinculadas} fotos vinculadas).`)
  } catch (errCat) {
    console.warn('Advertencia en carga de catálogo demo:', errCat.message)
  }
}

main().catch(err => {
  // No imprimir campos de datos de clientes ni variables de entorno.
  console.error('Error al inicializar el seed:', err.message)
  process.exitCode = 1
}).finally(() => prisma.$disconnect())
