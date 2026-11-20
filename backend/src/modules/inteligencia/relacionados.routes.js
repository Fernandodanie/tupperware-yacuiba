const express=require('express');
const prisma=require('../../config/database');
const {coCompras}=require('./analitica-pura');
const router=express.Router();
router.get('/:id',async(req,res)=>{
 const id=Number(req.params.id);
 if(!Number.isSafeInteger(id)||id<=0)return res.status(400).json({error:'Producto inválido'});
 try{
  const principal=await prisma.producto.findUnique({where:{id}});
  if(!principal)return res.status(404).json({error:'Producto no encontrado'});
  const pedidos=await prisma.pedido.findMany({where:{estado:'ENTREGADO',items:{some:{productoId:id}}},
    take:2000,select:{estado:true,items:{select:{productoId:true}}}});
  const pares=coCompras(pedidos,id).filter(x=>x.veces>=2).slice(0,6);
  let ids=pares.map(x=>x.id),criterio='Comprados juntos (mínimo 2 pedidos entregados)';
  if(!ids.length){
    const sim=await prisma.producto.findMany({where:{id:{not:id},categoriaId:principal.categoriaId,estado:'ACTIVO'},take:6,select:{id:true}});
    ids=sim.map(x=>x.id);criterio='Productos similares de la misma categoría';
  }
  if(!ids.length)return res.json({criterio,productos:[]});
  const productos=await prisma.producto.findMany({where:{id:{in:ids},estado:'ACTIVO'},
    select:{id:true,nombre:true,precio:true,stock:true}});
  productos.sort((a,b)=>ids.indexOf(a.id)-ids.indexOf(b.id));
  return res.json({criterio,productos});
 }catch(_){return res.status(503).json({error:'Sugerencias temporalmente no disponibles'})}
});
module.exports=router;
