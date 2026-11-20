#!/usr/bin/env node
// Restauración opcional desde el proyecto anterior; NUNCA sobreescribe por defecto.
const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const prisma = require('../src/config/database')
const { uploadsDir } = require('../src/config/env')
async function main() {
  const args = process.argv.slice(2)
  if (!args.includes('--aplicar')) { console.log('SIMULACIÓN. Usa --aplicar para restaurar si SobreNosotros está vacío.');return }
  const source = path.join(__dirname, '../seed-images/sobre-nosotros')
  const info = JSON.parse(await fs.readFile(path.join(source, 'contenido-original.json'),'utf8'))
  const current = await prisma.sobreNosotros.findUnique({where:{id:1}})
  if (current && (current.texto?.trim() || current.imagenUrl) && !args.includes('--forzar')) {
    console.log('Se conserva la sección de la dueña ya existente. Sin cambios.');return
  }
  const bytes = await fs.readFile(path.join(source,info.foto))
  const name = `duena-${crypto.createHash('sha256').update(bytes).digest('hex').slice(0,16)}.jpeg`
  const folder = path.join(uploadsDir,'sobre-nosotros')
  await fs.mkdir(folder,{recursive:true})
  const target = path.join(folder,name)
  await fs.writeFile(target, bytes, {flag:'wx'}).catch(e=>{if(e.code!=='EEXIST')throw e})
  await prisma.sobreNosotros.upsert({where:{id:1},create:{id:1,texto:info.texto,imagenUrl:`/uploads/sobre-nosotros/${name}`},update:{texto:info.texto,imagenUrl:`/uploads/sobre-nosotros/${name}`}})
  console.log('Se restauró Sobre Nosotros. Imagen persistente en el volumen uploads.')
}
main().catch(e=>{console.error('No se pudo restaurar Sobre Nosotros:',e.message);process.exitCode=1}).finally(()=>prisma.$disconnect())
