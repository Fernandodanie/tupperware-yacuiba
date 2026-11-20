#!/usr/bin/env node
/** Creación/restablecimiento manual del admin; la contraseña nunca se muestra ni registra. */
require('../src/config/env')
const { crearOActualizarAdmin } = require('../src/modules/auth/admin-bootstrap')

async function secretoOculto(prompt) {
  const { stdin, stdout } = process
  if (!stdin.isTTY || !stdout.isTTY || !stdin.setRawMode) {
    throw new Error('No hay terminal interactiva: usa ADMIN_PASSWORD desde un entorno seguro')
  }
  stdout.write(prompt)
  stdin.setRawMode(true)
  stdin.resume()
  return new Promise((resolve, reject) => {
    let valor = ''
    const limpiar = () => { stdin.removeListener('data', recibir); stdin.setRawMode(false); stdin.pause(); stdout.write('\n') }
    const recibir = (datos) => {
      for (const c of String(datos)) {
        if (c === '\u0003') { limpiar(); reject(new Error('Cancelado')); return }
        if (c === '\r' || c === '\n') { limpiar(); resolve(valor); return }
        if (c === '\u007f') { valor = valor.slice(0, -1); continue }
        if (c >= ' ' && c !== '\u007f') valor += c
      }
    }
    stdin.on('data', recibir)
  })
}
async function main() {
  const readline = require('node:readline/promises')
  const rl = readline.createInterface({ input: process.stdin, output: process.stdout })
  let telefono = process.env.ADMIN_PHONE
  if (!telefono) {
    if (!process.stdin.isTTY) throw new Error('Define ADMIN_PHONE en el entorno')
    telefono = (await rl.question('Teléfono del administrador: ')).trim()
  }
  rl.close()
  const clave = process.env.ADMIN_PASSWORD || await secretoOculto('Contraseña (no se mostrará): ')
  const prisma = require('../src/config/database')
  try {
    const estado = await crearOActualizarAdmin({ prisma, telefono, clave })
    process.stdout.write(`Cuenta administrativa ${estado}.\n`)
  } finally {
    await prisma.$disconnect()
  }
}
main().catch(() => {
  // Evitar imprimir valores recibidos, mensajes externos o trazas con datos privados.
  console.error('No se pudo crear/restablecer el admin. Revisa el teléfono, contraseña y conexión a PostgreSQL.')
  process.exitCode = 1
})
