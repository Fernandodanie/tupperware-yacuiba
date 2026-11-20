#!/usr/bin/env node
'use strict'
/* Por seguridad, la simulación nunca requiere conexión a PostgreSQL. */
const fs = require('node:fs/promises')
const path = require('node:path')
const { validarFilas, comprobarFotos, importar } = require('./importar-catalogo-lib')
async function main() {
  const args = process.argv.slice(2)
  const archivo = args.find(x => !x.startsWith('--'))
  const simular = args.includes('--simular')
  const i = args.indexOf('--admin-id')
  const id = i < 0 ? process.env.CATALOGO_ADMIN_ID : args[i + 1]
  if (!archivo || (!simular && (!id || !/^\d+$/.test(String(id))))) {
    console.error('Uso: node scripts/importar-catalogo.js /ruta/catalogo.csv [--simular] [--admin-id ID]')
    process.exitCode = 2; return
  }
  try {
    const completo = path.resolve(archivo)
    const contenido = await fs.readFile(completo, 'utf8')
    const { filas, errores } = validarFilas(contenido, path.dirname(completo))
    errores.push(...await comprobarFotos(filas))
    if (errores.length) {
      console.error(`Importación cancelada: ${errores.length} error(es) de validación:`)
      for (const e of errores) console.error(e) // Solo números de fila y validación, sin datos sensibles
      process.exitCode = 2; return
    }
    if (simular) { console.log(`SIMULACIÓN: ${filas.length} filas válidas; 0 escrituras. Las fotos no se procesaron.`); return }
    const prisma = require('../src/config/database')
    const { guardarImagen, eliminarImagenLocal } = require('../src/services/imagen-archivo')
    try {
      const resultado = await importar(filas, { prisma, adminId: Number(id), guardarImagen, eliminarImagenLocal })
      console.log(`Importación completada: ${JSON.stringify(resultado)}`)
    } finally { await prisma.$disconnect() }
  } catch (e) {
    console.error('Importación fallida:', e.message)
    process.exitCode = 1
  }
}
if (require.main === module) main()
module.exports = { main }
