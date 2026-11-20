'use strict'
const test=require('node:test')
const assert=require('node:assert/strict')
const fs=require('node:fs')
const path=require('node:path')
const {validar,verificarBaseDemo,importar}=require('../scripts/importar-demo-excel-lib')
const {validarFilas}=require('../scripts/importar-catalogo-lib')
const base=path.join(__dirname,'../../importaciones/excel-20261117')
const datos=JSON.parse(fs.readFileSync(path.join(base,'demo-sanitizado.json'),'utf8'))
const csv=fs.readFileSync(path.join(base,'catalogo-bs-54.csv'),'utf8')
test('catálogo CSV de 54 productos y 4 categorías con precios positivos en Bs, todo BORRADOR',()=>{
 const v=validarFilas(csv,base)
 assert.equal(v.errores.length,0)
 assert.equal(v.filas.length,54)
 assert.equal(new Set(v.filas.map(x=>x.categoria)).size,4)
 for (const r of v.filas) { assert.equal(r.estado,'BORRADOR');assert.ok(r.precio>0);assert.equal(r.foto,null) }
})
test('conjunto ficticio completo y referencialmente consistente',()=>{
 const v=validar(datos)
 assert.deepEqual(v,{categorias:4,productos:54,clientes:134,direcciones:134,favoritos:140,cupones:2,pedidos:198,items:421})
})
test('sin contraseñas ni teléfonos ni direcciones del Excel en el fixture',()=>{
 for(const c of datos.clientes){assert.ok(/^DEMO_TW_\d{6}$/.test(c.telefono));assert.ok(!('password' in c))}
 for(const d of datos.direcciones)assert.equal(d.calle,'Dirección ficticia')
})
test('rechaza inconsistencias en totales, relaciones y datos ficticios',()=>{
 const d=structuredClone(datos);d.pedidos[0].total+=1;assert.throws(()=>validar(d),/total/i)
 const d2=structuredClone(datos);d2.favoritos[0].producto_ref=9999;assert.throws(()=>validar(d2),/Favorito/i)
 const d3=structuredClone(datos);d3.clientes[0].telefono='70000001';assert.throws(()=>validar(d3),/anonimizado/i)
})
test('no permite producción, bases que no sean demo ni carga sin doble confirmación',()=>{
 const url='postgresql://user:password@db:5432/tupperware_demo?schema=public'
 assert.equal(verificarBaseDemo(url,{NODE_ENV:'development',PERMITIR_DATOS_DEMO:'SI',CONFIRMAR_DATOS_DEMO:'DATOS_FICTICIOS'}),'tupperware_demo')
 assert.throws(()=>verificarBaseDemo(url,{NODE_ENV:'production',PERMITIR_DATOS_DEMO:'SI',CONFIRMAR_DATOS_DEMO:'DATOS_FICTICIOS'}),/production/)
 assert.throws(()=>verificarBaseDemo('postgresql://user:pass@db:5432/tupperware_local',{NODE_ENV:'development',PERMITIR_DATOS_DEMO:'SI',CONFIRMAR_DATOS_DEMO:'DATOS_FICTICIOS'}),/demo|test/)
 assert.throws(()=>verificarBaseDemo(url,{NODE_ENV:'development'}),/confirmaciones/)
})
function fakePrisma(){
 let seq=1000
 const byPhone=new Map(),byCat=new Map(),dirList=[],favs=new Map(),cupones=new Map(),pedList=[],lineas=[]
 const cats=datos.categorias.map(x=>({id:x.ref,nombre:x.nombre}))
 const pp=datos.productos.map(p=>({id:p.ref,nombre:p.nombre,categoriaId:p.categoria_ref}))
 const store={
  categoria:{findMany:async()=>cats},producto:{findMany:async()=>pp},
  usuario:{findUnique:async({where})=>byPhone.get(where.telefono)||null,create:async({data})=>{const x={id:++seq,...data};byPhone.set(x.telefono,x);return x}},
  direccion:{findFirst:async({where})=>dirList.find(x=>x.usuarioId===where.usuarioId&&x.alias===where.alias&&x.calle===where.calle)||null,create:async({data})=>{const x={id:++seq,...data};dirList.push(x);return x}},
  favorito:{findUnique:async({where})=>favs.get(`${where.usuarioId_productoId.usuarioId}/${where.usuarioId_productoId.productoId}`)||null,create:async({data})=>{const x={id:++seq,...data};favs.set(`${data.usuarioId}/${data.productoId}`,x);return x}},
  cupon:{findUnique:async({where})=>cupones.get(where.codigo)||null,create:async({data})=>{const x={id:++seq,...data};cupones.set(x.codigo,x);return x}},
  pedido:{findFirst:async({where})=>pedList.find(x=>x.direccion===where.direccion)||null,create:async({data})=>{const x={id:++seq,...data};pedList.push(x);return x}},
  itemPedido:{create:async({data})=>{const x={id:++seq,...data};lineas.push(x);return x}},
  $transaction:async fn=>fn(store)
 }
 return {store,totales:()=>({clientes:byPhone.size,direcciones:dirList.length,favoritos:favs.size,cupones:cupones.size,pedidos:pedList.length,items:lineas.length})}
}
test('importación ficticia idempotente con Prisma simulado en dos ejecuciones',async()=>{
 const mock=fakePrisma();const env={NODE_ENV:'development',PERMITIR_DATOS_DEMO:'SI',CONFIRMAR_DATOS_DEMO:'DATOS_FICTICIOS'}
 const ctx={prisma:mock.store,bcrypt:{hash:async()=>'hash_irrecuperable_prueba'},url:'postgresql://demo:pass@db:5432/tupperware_demo',env}
 const a=await importar(datos,ctx)
 assert.deepEqual(mock.totales(),{clientes:134,direcciones:134,favoritos:140,cupones:2,pedidos:198,items:421})
 assert.equal(a.clientesNuevos,134); assert.equal(a.pedidosNuevos,198)
 const b=await importar(datos,ctx)
 assert.deepEqual(mock.totales(),{clientes:134,direcciones:134,favoritos:140,cupones:2,pedidos:198,items:421})
 assert.equal(b.clientesNuevos,0);assert.equal(b.pedidosNuevos,0);assert.equal(b.favoritosNuevos,0);assert.equal(b.itemsNuevos,0)
})
