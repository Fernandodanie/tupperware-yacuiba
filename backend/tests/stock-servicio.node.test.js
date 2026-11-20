// Integración de servicio con un almacén atómico en memoria; NO reemplaza PostgreSQL.
const test=require('node:test');
const assert=require('node:assert/strict');
const path=require('node:path');
const dbPath=require.resolve('../src/config/database');
const couponPath=require.resolve('../src/modules/cupones/cupones.service');
const servicePath=require.resolve('../src/modules/pedidos/pedidos.service');
const before=process.env.NODE_ENV;
process.env.NODE_ENV='production';
let stock=1,state='ACTIVO',pedido=null;
const producto={id:8,nombre:'Botella de prueba',precio:120,stock:1,estado:'ACTIVO'};
const tx={
 usuario:{async findUnique(){return {id:1,nombre:'Cliente de prueba',telefono:'70000000'}}},
 direccion:{async findUnique(){return null}},
 producto:{
  async findUnique(){return {...producto,stock,estado:state}},
  async updateMany({where,data}){
   if(data.stock?.decrement){if(stock<where.stock.gte || state!=='ACTIVO')return {count:0};stock-=data.stock.decrement;return {count:1}}
   if(where.stock===0&&stock===0){state=data.estado;return {count:1}}
   if(where.estado==='AGOTADO'){state=data.estado;return {count:1}}
   return {count:0}
  },
  async update({data}){stock+=data.stock.increment;return {...producto,stock}}
 },
 pedido:{
  async create({data}){
   pedido={id:99,usuarioId:data.usuarioId,estado:data.estado,total:data.total,subtotal:data.subtotal,
     descuentoAplicado:data.descuentoAplicado,items:data.items.create.map(x=>({...x,productoId:8})),cuponId:null};return pedido;
  },
  async findUnique(){return pedido},
  async updateMany({where,data}){if(!pedido||!where.estado.in.includes(pedido.estado))return {count:0};pedido.estado=data.estado;return {count:1}}
 },
 cupon:{async update(){throw Error('No coupon expected')}}
};
const fake={$transaction:async cb=>cb(tx)};
require.cache[dbPath]={id:dbPath,filename:dbPath,loaded:true,exports:fake};
require.cache[couponPath]={id:couponPath,filename:couponPath,loaded:true,exports:{validar:async()=>null,consumir:async()=>null}};
const servicio=require(servicePath);
process.env.NODE_ENV=before;

test('el precio del pedido se deriva de PostgreSQL, no del enviado por el cliente',async()=>{
 const p=await servicio.crear({items:[{productoId:8,cantidad:1,precioUnitario:1}]},1);
 assert.equal(p.total,120);assert.equal(stock,0);assert.equal(state,'AGOTADO');
});
test('una segunda compra simultánea no puede reservar stock agotado',async()=>{
 await assert.rejects(()=>servicio.crear({items:[{productoId:8,cantidad:1,precioUnitario:1}]},1),/no disponible|Stock insuficiente/);
 assert.equal(stock,0)
});
test('cancelación desde cambio de estado administrativo restituye stock una sola vez',async()=>{
 await servicio.cambiarEstado(99, 'CANCELADO');
 assert.equal(stock,1);assert.equal(pedido.estado,'CANCELADO');
 await assert.rejects(()=>servicio.cambiarEstado(99,'CANCELADO'),/No se puede cancelar/);
 assert.equal(stock,1);
});
