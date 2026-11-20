#!/usr/bin/env node
// No borra archivos: elimina SOLO las relaciones FotoProducto previa confirmación.
const prisma = require('../src/config/database')
async function main() {
  const total = await prisma.fotoProducto.count()
  if (!process.argv.includes('--aplicar')) {console.log(`Simulación: ${total} referencias de fotos; ningún cambio.`);return}
  if (process.env.CONFIRMAR_RETIRAR_FOTOS !== 'SI') throw new Error('Define CONFIRMAR_RETIRAR_FOTOS=SI y usa --aplicar')
  const resultado=await prisma.fotoProducto.deleteMany({})
  console.log(`${resultado.count} referencias retiradas; archivos de uploads conservados para respaldo.`)
}
main().catch(e=>{console.error(e.message);process.exitCode=1}).finally(()=>prisma.$disconnect())
