/** Estadística descriptiva RFM y cesta conjunta, sin inventar ventas. */
function segmentosRfm(usuarios, pedidos, hoy=new Date()) {
  const agrupados=new Map();
  for(const p of pedidos){
    if(p.estado!=='ENTREGADO')continue;
    const a=agrupados.get(p.usuarioId)||{pedidos:0,monto:0,ultima:new Date(0)};
    a.pedidos++; a.monto+=Number(p.total)||0;
    const d=new Date(p.creadoEn);if(d>a.ultima)a.ultima=d;
    agrupados.set(p.usuarioId,a);
  }
  return usuarios.filter(x=>x.rol==='CLIENTE').map(u=>{
    const r=agrupados.get(u.id);
    const recencia=r?Math.max(0,Math.floor((+hoy-r.ultima)/86400000)):null;
    let segmento='Sin compras entregadas';
    if(r){
      if(r.pedidos>=3 && recencia<=90)segmento='Fieles';
      else if(r.pedidos>=2 && recencia>120)segmento='En riesgo';
      else if(r.pedidos===1 && recencia<=60)segmento='Nuevos';
      else segmento='Ocasionales';
    }
    return {id:u.id,nombre:u.nombre,telefono:u.telefono,recencia_dias:recencia,
      frecuencia:r?.pedidos||0,monto_bs:Math.round((r?.monto||0)*100)/100,segmento};
  }).sort((a,b)=>b.monto_bs-a.monto_bs);
}
function coCompras(pedidos,productoId){
  const counts=new Map();
  for(const pedido of pedidos){
    if(pedido.estado!=='ENTREGADO')continue;
    const ids=[...new Set((pedido.items||[]).map(i=>i.productoId))];
    if(!ids.includes(productoId))continue;
    for(const id of ids)if(id!==productoId)counts.set(id,(counts.get(id)||0)+1);
  }
  return [...counts].sort((a,b)=>b[1]-a[1]).map(([id,veces])=>({id,veces}));
}
module.exports={segmentosRfm,coCompras};
