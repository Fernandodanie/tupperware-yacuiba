const { test } = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { execFileSync, spawnSync } = require('node:child_process')
const { parseCSV, validarFilas, comprobarFotos, importar } = require('../scripts/importar-catalogo-lib')
const CAB = 'nombre,descripcion,precio,stock,categoria,estado,foto\n'
const simple = 'Caja,Demo sin datos reales,89.90,3,conservacion,BORRADOR,\n'

test('CSV maneja BOM, CRLF y comillas con coma', () => {
  const v = parseCSV('\uFEFF'+CAB.replace(/\n/g,'\r\n')+'"Caja, M",Descripción,12.20,0,cocina,ACTIVO,\r\n')
  assert.equal(v.length, 2);assert.equal(v[1][0], 'Caja, M')
})
test('validación previa detecta precio, stock, estado, foto insegura y duplicados', () => {
  const s = CAB+'Caja,Demo,-2,2,cocina,ACTIVO,\nCaja,Demo,12,1,cocina,ACTIVO,\nCaja,Demo,12,abc,cocina,ACTIVO,\nCaja,Demo,12,2,cocina,INEXISTENTE,\nCaja,Demo,12,2,cocina,ACTIVO,../secreto.jpg\nCaja,Demo,12,2,cocina,ACTIVO,\n'
  const r=validarFilas(s,'/tmp');assert.ok(r.errores.length>=5);assert.equal(r.filas.length, 0)
})
test('modo --simular no importa librerías DB ni escribe', async () => {
  const d=await fs.mkdtemp(path.join(os.tmpdir(),'tw-catalogo-'))
  const p=path.join(d,'catalogo.csv');await fs.writeFile(p,CAB+simple)
  try {
    const r=spawnSync(process.execPath,[path.resolve(__dirname,'../scripts/importar-catalogo.js'),p,'--simular'],{encoding:'utf8',env:{PATH:process.env.PATH}})
    assert.equal(r.status,0,r.stderr);assert.match(r.stdout,/0 escrituras/)
  } finally {await fs.rm(d,{recursive:true,force:true})}
})
test('fotos: la ruta debe estar dentro de fotos/, no symlink, tamaño y cabecera correctos',async()=>{
  const d=await fs.mkdtemp(path.join(os.tmpdir(),'tw-fotos-'));await fs.mkdir(path.join(d,'fotos'))
  const real=path.join(d,'fotos','prueba.jpg');await fs.writeFile(real,Buffer.from([255,216,255,0,0,0,0,0,0,0,0,0]))
  try {
    const r=validarFilas(CAB+'Caja,Demo,12,1,cocina,ACTIVO,fotos/prueba.jpg\n',d)
    assert.equal(r.errores.length,0);assert.deepEqual(await comprobarFotos(r.filas),[])
    await fs.rm(real);await fs.symlink('/etc/passwd',real)
    assert.equal((await comprobarFotos(r.filas)).length,1)
  } finally {await fs.rm(d,{recursive:true,force:true})}
})
test('importar dos veces es idempotente y asocia una sola foto',async()=>{
  const d=await fs.mkdtemp(path.join(os.tmpdir(),'tw-import-'));await fs.mkdir(path.join(d,'fotos'))
  await fs.writeFile(path.join(d,'fotos','a.png'),Buffer.from([137,80,78,71,13,10,26,10,0,0,0,0]))
  const {filas,errores}=validarFilas(CAB+'Caja,Demo,89.90,3,conservacion,ACTIVO,fotos/a.png\n',d)
  assert.equal(errores.length,0)
  const cats=[],products=[],photos=[];let id=1;let calls=0
  const prisma={
    usuario:{findUnique:async()=>({id:1,rol:'ADMIN'})},
    categoria:{findMany:async()=>cats,create:async({data})=>{const o={id:id++,...data};cats.push(o);return o}},
    producto:{findFirst:async({where})=>{const obj=products.find(o=>o.categoriaId===where.categoriaId&&o.nombre.toLowerCase()===where.nombre.equals.toLowerCase());return obj?{...obj,fotos:photos.filter(p=>p.productoId===obj.id)}:null},
      create:async({data})=>{const o={id:id++,...data};products.push(o);return {...o,fotos:[]}},
      update:async({where,data})=>Object.assign(products.find(o=>o.id===where.id),data)},
    fotoProducto:{create:async({data})=>{photos.push(data);return data}}
  }
  const deps={prisma,adminId:1,guardarImagen:async()=>{calls++;return {url:'/uploads/productos/prueba.webp'}},eliminarImagenLocal:async()=>{}}
  try {
    const a=await importar(filas,deps);const b=await importar(filas,deps)
    assert.deepEqual([a.nuevos,a.categoriasCreadas,a.fotosCargadas],[1,1,1])
    assert.deepEqual([b.nuevos,b.actualizados,b.sinCambios,b.fotosCargadas],[0,0,1,0])
    assert.equal(products.length,1);assert.equal(cats.length,1);assert.equal(photos.length,1);assert.equal(calls,1)
  } finally {await fs.rm(d,{recursive:true,force:true})}
})


test('reorganizar categorías conserva ID e historial del producto sin duplicarlo', async () => {
  const existing={id:71,nombre:'Botella infantil',descripcion:'Anterior',precio:80,stock:4,estado:'ACTIVO',categoriaId:1,fotos:[]};
  const cats=[{id:1,nombre:'Antigua'},{id:2,nombre:'Botellas y termos'}];
  let createCalled=0;
  const prisma={
    usuario:{findUnique:async()=>({id:1,rol:'ADMIN'})},
    categoria:{findMany:async()=>cats,create:async()=>{throw Error('No debe crear categoría')}},
    producto:{
      findFirst:async({where})=>where.categoriaId===1?existing:null,
      findMany:async({where})=>where.nombre.equals===existing.nombre?[existing]:[],
      create:async()=>{createCalled++;throw Error('No debe crear producto')},
      update:async({where,data})=>{assert.equal(where.id,71);Object.assign(existing,data);return existing}
    },
    fotoProducto:{}
  };
  const fila={numero:2,nombre:'Botella infantil',descripcion:'Nueva',precio:80,stock:4,
    categoria:'Botellas y termos',estado:'ACTIVO',foto:null};
  const deps={prisma,adminId:1,guardarImagen:async()=>{},eliminarImagenLocal:async()=>{}};
  const r=await importar([fila],deps);
  assert.deepEqual([r.nuevos,r.actualizados,createCalled],[0,1,0]);
  assert.equal(existing.categoriaId,2);
  const r2=await importar([fila],deps);
  assert.equal(r2.sinCambios,1);
});
