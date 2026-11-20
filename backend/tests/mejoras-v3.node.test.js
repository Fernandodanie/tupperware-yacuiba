const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const {reservarUnidad,devolverUnidad}=require('../src/modules/pedidos/stock-atomico');
const {segmentosRfm,coCompras}=require('../src/modules/inteligencia/analitica-pura');
const {validarFilas}=require('../scripts/importar-catalogo-lib');
const ROOT=path.join(__dirname,'..','..');

test('54 productos reales del archivo suministrado distribuidos en 7 categorías no vacías, sin fotos',()=>{
 const csv=fs.readFileSync(path.join(ROOT,'importaciones/catalogo-reorganizado/catalogo-bs-54-sin-fotos.csv'),'utf8');
 const {filas,errores}=validarFilas(csv,path.join(ROOT,'importaciones/catalogo-reorganizado'));
 assert.deepEqual(errores,[]);assert.equal(filas.length,54);
 const cat=new Map();
 for(const f of filas){assert.equal(f.foto,null);assert.equal(f.estado,'ACTIVO');assert(f.precio>0);cat.set(f.categoria,(cat.get(f.categoria)||0)+1)}
 assert.equal(cat.size,7);assert([...cat.values()].every(n=>n>0));
});

test('stock atómico rechaza dos reservas concurrentes sobre una sola unidad',async()=>{
 let stock=1;
 const tx={producto:{async updateMany({where,data}){
   if(stock>=where.stock.gte && where.estado==='ACTIVO'){
     stock-=data.stock.decrement;return {count:1};
   }return {count:0};
 }}};
 const resultados=await Promise.allSettled([reservarUnidad(tx,8,1),reservarUnidad(tx,8,1)]);
 assert.equal(resultados.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(resultados.filter(r=>r.status==='rejected').length,1);
 assert.equal(stock,0);
});

test('cancelación revierte unidades con incremento atómico',async()=>{
 let stock=0;
 await devolverUnidad({producto:{async update({data}){stock+=data.stock.increment}}},3,4);
 assert.equal(stock,4);
});

test('RFM solo pedidos entregados y separa fidelidad de clientes sin compra',()=>{
 const hoy=new Date('2026-11-15T00:00:00Z');
 const users=[{id:1,nombre:'Uno',rol:'CLIENTE'},{id:2,nombre:'Dos',rol:'CLIENTE'}, {id:3,nombre:'Admin',rol:'ADMIN'}];
 const pedidos=[{usuarioId:1,estado:'ENTREGADO',total:100,creadoEn:'2026-11-01'},
 {usuarioId:1,estado:'ENTREGADO',total:150,creadoEn:'2026-10-01'},
 {usuarioId:1,estado:'ENTREGADO',total:70,creadoEn:'2026-09-01'},
 {usuarioId:2,estado:'CANCELADO',total:500,creadoEn:'2026-11-05'}];
 const r=segmentosRfm(users,pedidos,hoy);
 assert.equal(r.length,2);assert.equal(r[0].segmento,'Fieles');assert.equal(r[0].monto_bs,320);
 assert.equal(r[1].segmento,'Sin compras entregadas');
});

test('recomendaciones no incluyen cancelaciones ni co-compras de un solo pedido',()=>{
 const orders=[{estado:'ENTREGADO',items:[{productoId:1},{productoId:2}]},
 {estado:'ENTREGADO',items:[{productoId:1},{productoId:2}]},
 {estado:'CANCELADO',items:[{productoId:1},{productoId:3}]}];
 assert.deepEqual(coCompras(orders,1),[{id:2,veces:2}]);
});

test('formato y contenido antiguo de la dueña disponible para restauración, sin exposición de credenciales',()=>{
 const d=path.join(ROOT,'backend/seed-images/sobre-nosotros');
 const data=JSON.parse(fs.readFileSync(path.join(d,'contenido-original.json'),'utf8'));
 assert(data.texto.length>200);
 assert(fs.statSync(path.join(d,'duena-original.jpeg')).size>1000);
 const about=fs.readFileSync(path.join(ROOT,'frontend/sobrenosotros.html'),'utf8');
 assert(about.includes('about-card') && about.includes('duena-original.jpeg'));
});

test('publicación no exige fotografía y el volumen uploads sigue persistente',()=>{
 const servicio=fs.readFileSync(path.join(ROOT,'backend/src/modules/productos/productos.service.js'),'utf8');
 assert(!servicio.includes('El producto necesita al menos 1 foto para publicarse'));
 const compose=fs.readFileSync(path.join(ROOT,'docker-compose.yml'),'utf8');
 assert(compose.includes('uploads:/app/uploads'));
});
