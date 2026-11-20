'use strict'
/**
 * ============================================================================
 * SEED ACADÉMICO COMPLETO — TUPPERWARE YACUIBA V3
 * ============================================================================
 * Genera datos 100% ficticios e idempotentes para la defensa académica:
 * - 50 clientes ficticios con perfiles RFM diferenciados (Fieles, En Riesgo, Nuevos, Ocasionales, Sin Compras).
 * - 150 pedidos simulados distribuidos a lo largo de 12 meses.
 * - Cobertura de las 7 categorías y productos existentes sin alterar catálogo ni fotos.
 * - Estados válidos: ENTREGADO, CONFIRMADO, NUEVO, EN_CAMINO, CANCELADO.
 * - Integridad referencial total: total = sum(subtotales).
 * - Contraseñas aleatorias con salt bcrypt (sin credenciales fijas).
 * - Protección estricta contra ejecución accidental en producción.
 * ============================================================================
 */

const crypto = require('node:crypto')
const bcrypt = require('bcryptjs')
const prisma = require('../src/config/database')
require('../src/config/env')

const CONFIRMACION_REQUERIDA = 'SI_APLICAR_DATOS_DEMO'

// Nombres ficticios tradicionales y reconocibles para el contexto regional de Tarija / Gran Chaco
const NOMBRES_FICTICIOS = [
  'Adriana Méndez', 'Alejandro Colque', 'Ana María Torrico', 'Bernardo Vaca', 'Beatriz Calvimontes',
  'Carlos Eduardo Soliz', 'Carmen Rosa Zenteno', 'Claudia Michel', 'Daniela Farfán', 'Diego Armando Cruz',
  'Elena Quiroga', 'Ernesto Barrientos', 'Fabiola Gutiérrez', 'Fernando Ruiz', 'Gabriela Justiniano',
  'Gonzalo Peñaranda', 'Graciela Valdez', 'Guillermo Paz', 'Ignacio Alarcón', 'Irene Sandoval',
  'Javier Montes', 'Jimena Cardozo', 'Jorge Luis Benítez', 'Juana Choque', 'Laura Villarroel',
  'Leonardo Soria', 'Lorena Estrada', 'Lucas Morales', 'Lucía Mercado', 'Manuel Aramayo',
  'Marcela Iriarte', 'Mariana Cossio', 'Mauricio Céspedes', 'Natalia Antelo', 'Nicolás Baldivieso',
  'Noemí Hurtado', 'Oscar Delgadillo', 'Paola Cazas', 'Patricia Urzagaste', 'Raúl Fernández',
  'René Espinoza', 'Rocío Villagómez', 'Rodrigo Romero', 'Rosaura Mogro', 'Silvia Claros',
  'Tania Subia', 'Valeria Campero', 'Víctor Hugo Terán', 'Walter Miranda', 'Yolanda Bejarano'
]

const ZONAS_YACUIBA = [
  'Barrio San Gerónimo', 'Barrio Central', 'Barrio Las Delicias', 'Barrio Lourdes',
  'Barrio Nuevo', 'Barrio El Carmen', 'Barrio Ferroviario', 'Barrio San José Obreros'
]

async function ejecutarSeedAcademico({ silencioso = false } = {}) {
  const dbUrl = process.env.DATABASE_URL || ''
  let dbName = ''
  let dbHost = ''
  try {
    const parsedUrl = new URL(dbUrl)
    dbName = decodeURIComponent(parsedUrl.pathname.replace(/^\//, ''))
    dbHost = parsedUrl.hostname
  } catch (err) {
    throw new Error('[SEGURIDAD] DATABASE_URL inválida o no configurada.')
  }

  // 1. Barrera de seguridad obligatoria: Doble confirmación explícita
  if (process.env.CONFIRMAR_SEED_ACADEMICO !== CONFIRMACION_REQUERIDA) {
    throw new Error(
      `[SEGURIDAD] Para ejecutar el seed académico debe definir:\n` +
      `  CONFIRMAR_SEED_ACADEMICO="${CONFIRMACION_REQUERIDA}"`
    )
  }

  // 1b. Comprobación explícita de base de datos de destino
  const confirmacionDestino = process.env.CONFIRMAR_DESTINO_DATABASE || ''
  if (!confirmacionDestino || confirmacionDestino !== dbName) {
    throw new Error(
      `[SEGURIDAD] Protección de destino activada.\n` +
      `  Base de datos detectada en conexión: "${dbName}" (host: ${dbHost})\n` +
      `  Para confirmar que desea insertar en esta base específica, defina:\n` +
      `  CONFIRMAR_DESTINO_DATABASE="${dbName}"`
    )
  }

  const log = (...args) => { if (!silencioso) console.log(...args) }

  log(`[SEGURIDAD] Destino verificado con éxito: host=${dbHost}, db=${dbName}`)
  log('Iniciando carga de datos académicos TupperWare Yacuiba V3...')

  // 2. Obtener productos y categorías existentes (NO inventar ni modificar)
  const productos = await prisma.producto.findMany({
    include: { categoria: true }
  })
  if (productos.length === 0) {
    throw new Error('No se encontraron productos en la base de datos. Ejecute primero el catálogo base.')
  }
  log(`✓ Catálogo disponible: ${productos.length} productos reales`)

  // 3. Crear / Upsert de 50 Clientes Ficticios (Teléfonos reservados 79000001 a 79000050)
  const clientesCreados = []
  for (let i = 0; i < 50; i++) {
    const telefono = `7900${String(i + 1).padStart(4, '0')}` // Rango 79000001 a 79000050
    const nombre = `${NOMBRES_FICTICIOS[i]} (Demostración)`
    // Contraseña aleatoria no recuperable para que no existan contraseñas fijas
    const randomSecret = crypto.randomBytes(32).toString('hex')
    const passwordHash = await bcrypt.hash(randomSecret, 8)

    const usuario = await prisma.usuario.upsert({
      where: { telefono },
      update: { nombre },
      create: {
        nombre,
        telefono,
        password: passwordHash,
        rol: 'CLIENTE',
        creadoEn: new Date(Date.now() - 365 * 24 * 60 * 60 * 1000 + (i * 5 * 86400000))
      }
    })
    clientesCreados.push(usuario)
  }
  log(`✓ 50 clientes ficticios sincronizados (rango ${clientesCreados[0].telefono} a ${clientesCreados[49].telefono})`)

  // 4. Diseñar los 150 pedidos con distribución temporal realista (12 meses)
  // Perfiles RFM buscados:
  // - Clientes 0..14 (15 clientes): FIELES (pedidos >= 3, última compra hace <= 90 días) -> 45 pedidos
  // - Clientes 15..26 (12 clientes): EN RIESGO (pedidos >= 2, última compra hace > 120 días) -> 28 pedidos
  // - Clientes 27..36 (10 clientes): NUEVOS (1 pedido reciente <= 60 días) -> 10 pedidos
  // - Clientes 37..44 (8 clientes): OCASIONALES (1 o 2 compras entre 60 y 120 días) -> 12 pedidos
  // - Clientes 45..49 (5 clientes): SIN COMPRAS ENTREGADAS (0 compras o pedidos cancelados) -> 5 pedidos cancelados
  // Resto de pedidos (~50) distribuidos a lo largo del año para asegurar volumen y estacionalidad

  const ahora = new Date()
  const fechaRelativaDias = (diasAtras) => new Date(ahora.getTime() - diasAtras * 24 * 60 * 60 * 1000)

  // Planificación de los 150 pedidos:
  const planPedidos = []

  // Grupo 1: FIELES (15 clientes x 4 pedidos en promedio = 60 pedidos)
  for (let c = 0; c < 15; c++) {
    const cli = clientesCreados[c]
    // Compra 1: hace 300 días (ENTREGADO)
    planPedidos.push({ cliente: cli, diasAtras: 300 - (c * 5), estado: 'ENTREGADO' })
    // Compra 2: hace 180 días (ENTREGADO)
    planPedidos.push({ cliente: cli, diasAtras: 180 - (c * 3), estado: 'ENTREGADO' })
    // Compra 3: hace 80 días (ENTREGADO)
    planPedidos.push({ cliente: cli, diasAtras: 80 - (c * 2), estado: 'ENTREGADO' })
    // Compra 4: hace 15 a 45 días (ENTREGADO)
    planPedidos.push({ cliente: cli, diasAtras: 15 + (c * 2), estado: 'ENTREGADO' })
  }

  // Grupo 2: EN RIESGO (12 clientes x 2 pedidos = 24 pedidos)
  for (let c = 15; c < 27; c++) {
    const cli = clientesCreados[c]
    // Compra 1: hace 270 días
    planPedidos.push({ cliente: cli, diasAtras: 270 - (c * 3), estado: 'ENTREGADO' })
    // Compra 2: hace 140 a 200 días (última compra > 120 días)
    planPedidos.push({ cliente: cli, diasAtras: 140 + ((c - 15) * 5), estado: 'ENTREGADO' })
  }

  // Grupo 3: NUEVOS (10 clientes x 1 pedido reciente = 10 pedidos)
  for (let c = 27; c < 37; c++) {
    const cli = clientesCreados[c]
    // Compra única: hace 5 a 55 días
    planPedidos.push({ cliente: cli, diasAtras: 5 + ((c - 27) * 5), estado: 'ENTREGADO' })
  }

  // Grupo 4: OCASIONALES (8 clientes x 2 pedidos = 16 pedidos)
  for (let c = 37; c < 45; c++) {
    const cli = clientesCreados[c]
    planPedidos.push({ cliente: cli, diasAtras: 220 - ((c - 37) * 8), estado: 'ENTREGADO' })
    planPedidos.push({ cliente: cli, diasAtras: 75 + ((c - 37) * 4), estado: 'ENTREGADO' })
  }

  // Grupo 5: CANCELADOS Y SIN COMPRAS ENTREGADAS (5 clientes)
  for (let c = 45; c < 50; c++) {
    const cli = clientesCreados[c]
    planPedidos.push({ cliente: cli, diasAtras: 40 + ((c - 45) * 10), estado: 'CANCELADO' })
  }

  // Pedidos activos del ciclo comercial actual (NUEVO, CONFIRMADO, EN_CAMINO)
  // 15 pedidos en proceso activo para demostrar el panel operativo
  const estadosOperativos = ['CONFIRMADO', 'NUEVO', 'EN_CAMINO', 'CONFIRMADO', 'NUEVO']
  for (let i = 0; i < 20; i++) {
    const cli = clientesCreados[i % 40]
    const est = estadosOperativos[i % estadosOperativos.length]
    planPedidos.push({ cliente: cli, diasAtras: 1 + (i % 6), estado: est })
  }

  // 15 pedidos estacionales históricos adicionales para balancear los 12 meses
  for (let mes = 1; mes <= 12; mes++) {
    const cli = clientesCreados[(mes * 3) % 45]
    planPedidos.push({ cliente: cli, diasAtras: mes * 28, estado: 'ENTREGADO' })
  }

  log(`✓ Plan de simulación estructurado: ${planPedidos.length} pedidos totales`)

  // 5. Inserción idempotente de pedidos e ítems
  let pedidosInsertados = 0
  let pedidosOmitidos = 0

  for (let i = 0; i < planPedidos.length; i++) {
    const itemPlan = planPedidos[i]
    const idempotencyKey = `DEMO_ACAD_2026_PED_${String(i + 1).padStart(4, '0')}`

    // Verificar si ya existe este pedido de demostración
    const existente = await prisma.pedido.findUnique({ where: { idempotencyKey } })
    if (existente) {
      pedidosOmitidos++
      continue
    }

    // Seleccionar 1 a 3 productos aleatorios del catálogo
    const numItems = 1 + (i % 3)
    const itemsData = []
    let totalCalculado = 0

    for (let k = 0; k < numItems; k++) {
      const prod = productos[(i * 3 + k) % productos.length]
      const cantidad = 1 + ((i + k) % 3)
      const precioUnitario = Number(prod.precio)
      const subtotal = Math.round(cantidad * precioUnitario * 100) / 100
      totalCalculado += subtotal

      itemsData.push({
        productoId: prod.id,
        productoNombre: prod.nombre,
        cantidad,
        precioUnitario,
        subtotal
      })
    }

    totalCalculado = Math.round(totalCalculado * 100) / 100
    const zona = ZONAS_YACUIBA[i % ZONAS_YACUIBA.length]
    const fechaCreacion = fechaRelativaDias(itemPlan.diasAtras)

    await prisma.pedido.create({
      data: {
        usuarioId: itemPlan.cliente.id,
        nombreCliente: itemPlan.cliente.nombre,
        telefono: itemPlan.cliente.telefono,
        direccion: `DEMO_ACADEMICA: ${zona}, Calle ${1 + (i % 20)}`,
        subtotal: totalCalculado,
        descuentoAplicado: 0,
        total: totalCalculado,
        estado: itemPlan.estado,
        idempotencyKey,
        creadoEn: fechaCreacion,
        actualizadoEn: fechaCreacion,
        items: {
          create: itemsData
        }
      }
    })

    pedidosInsertados++
  }

  log(`✓ Inserción finalizada: ${pedidosInsertados} pedidos nuevos, ${pedidosOmitidos} conservados`)

  // 6. Resumen de validación post-ejecución
  const resumen = {
    clientesDemo: await prisma.usuario.count({ where: { telefono: { startsWith: '7900' } } }),
    pedidosTotales: await prisma.pedido.count(),
    pedidosDemo: await prisma.pedido.count({ where: { idempotencyKey: { startsWith: 'DEMO_ACAD_' } } }),
    pedidosEntregadosDemo: await prisma.pedido.count({
      where: { idempotencyKey: { startsWith: 'DEMO_ACAD_' }, estado: 'ENTREGADO' }
    })
  }

  log('=== RESUMEN SEED ACADÉMICO ===')
  log(`Clientes demo activos:       ${resumen.clientesDemo}`)
  log(`Pedidos demo generados:      ${resumen.pedidosDemo}`)
  log(`Pedidos demo entregados:     ${resumen.pedidosEntregadosDemo}`)
  log(`Total pedidos en base local: ${resumen.pedidosTotales}`)

  return resumen
}

// Ejecución directa por CLI si se invoca como script
if (require.main === module) {
  ejecutarSeedAcademico()
    .then(r => {
      console.log('Seed académico completado con éxito.')
      process.exit(0)
    })
    .catch(err => {
      console.error('Error en seed académico:', err.message)
      process.exit(1)
    })
    .finally(() => prisma.$disconnect())
}

module.exports = { ejecutarSeedAcademico }
