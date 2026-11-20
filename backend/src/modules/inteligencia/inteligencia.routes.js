const express=require('express');
const prisma=require('../../config/database');
const {verifyToken,requireRole}=require('../../middlewares/auth');
const {segmentosRfm}=require('./analitica-pura');
const router=express.Router();
router.use(verifyToken,requireRole('ADMIN'));
router.get('/clientes',async(req,res)=>{
 try{
  const [usuarios,pedidos]=await Promise.all([
    prisma.usuario.findMany({select:{id:true,nombre:true,telefono:true,rol:true}}),
    prisma.pedido.findMany({where:{estado:'ENTREGADO'},select:{usuarioId:true,total:true,creadoEn:true,estado:true}})
  ]);
  const lista=segmentosRfm(usuarios,pedidos);
  const conteos={};for(const cliente of lista)conteos[cliente.segmento]=(conteos[cliente.segmento]||0)+1;
  res.json({fuente:'real',criterio:'Solo pedidos entregados',total:lista.length,segmentos:conteos,clientes:lista});
 }catch(_){res.status(503).json({error:'No se pudo analizar a los clientes'})}
});
router.get('/stock',async(req,res)=>{
 try{
  const productos=await prisma.producto.findMany({where:{estado:{not:'ELIMINADO'}},select:{id:true,nombre:true,stock:true,estado:true,categoria:{select:{nombre:true}}}});
  const limite=Number.parseInt(req.query.umbral||'5',10);
  if(!Number.isInteger(limite)||limite<0||limite>500)return res.status(400).json({error:'Umbral inválido'});
  res.json({umbral:limite,productos:productos.filter(p=>p.stock<=limite).sort((a,b)=>a.stock-b.stock)});
 }catch(_){res.status(503).json({error:'Inventario no disponible'})}
});
module.exports=router;
