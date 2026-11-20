// Migraciones desplegadas al iniciar; nunca se ejecuta 'migrate dev' en el contenedor.
const { spawnSync, spawn } = require('child_process')
const path = require('path')

function ejecutar(comando, args) {
  const resultado = spawnSync(comando, args, { stdio: 'inherit', env: process.env })
  if (resultado.status !== 0) process.exit(resultado.status || 1)
}

const prisma = path.join(__dirname, '../node_modules/prisma/build/index.js')
ejecutar(process.execPath, [prisma, 'migrate', 'deploy', '--schema', path.join(__dirname, '../prisma/schema.prisma')])

// El seed se permite automáticamente solo en desarrollo, nunca en producción.
if (process.env.NODE_ENV === 'development' && process.env.RUN_INITIAL_SEED === 'true') {
  ejecutar(process.execPath, [path.join(__dirname, '../prisma/seed.js')])
  if (process.env.SEED_ADMIN_PHONE) {
    const envSeed = Object.assign({}, process.env, { SEED_IMAGES_ADMIN_PHONE: process.env.SEED_ADMIN_PHONE })
    const res = spawnSync(process.execPath, [path.join(__dirname, 'cargar-imagenes-seed.js')], { stdio: 'inherit', env: envSeed })
    if (res.status !== 0) console.warn('Advertencia: la hidratación automática de imágenes seed reportó código no cero.')
  }
}

const servidor = spawn(process.execPath, [path.join(__dirname, '../server.js')], { stdio: 'inherit', env: process.env })
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => servidor.kill(signal))
servidor.on('exit', (code, signal) => process.exit(code || (signal ? 1 : 0)))
