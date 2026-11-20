#!/usr/bin/env node
'use strict'
const fs=require('node:fs')
const path=require('node:path')
const {validar,verificarBaseDemo,importar}=require('./importar-demo-excel-lib')
async function main(args=process.argv.slice(2),env=process.env){
  const ruta=args.find(x=>!x.startsWith('--'))
  const simular=args.includes('--simular')
  if(!ruta || !args.includes('--confirmar-datos-ficticios')){
    console.error('Uso: node scripts/importar-demo-excel.js demo-sanitizado.json --simular|--importar --confirmar-datos-ficticios')
    process.exitCode=2;return
  }
  try{
    const datos=JSON.parse(fs.readFileSync(path.resolve(ruta),'utf8'))
    const resumen=validar(datos)
    if(simular){console.log('SIMULACIÓN: datos ficticios anonimizados. Cero escrituras.');console.log(JSON.stringify(resumen));return resumen}
    if(!args.includes('--importar'))throw new Error('Indicar --simular o --importar explícitamente')
    verificarBaseDemo(env.DATABASE_URL,env)
    const prisma=require('../src/config/database')
    const bcrypt=require('bcryptjs')
    try {const r=await importar(datos,{prisma,bcrypt,url:env.DATABASE_URL,env});console.log('Importación de prueba completada:',JSON.stringify(r));return r}
    finally {await prisma.$disconnect()}
  }catch(e){console.error('No se importaron datos de manera automática:',e.message);process.exitCode=1}
}
if(require.main===module)main()
module.exports={main}
