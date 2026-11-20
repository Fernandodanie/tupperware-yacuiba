(() => {
 const elem=document.getElementById('resultado-monitoreo');if(!elem)return;
 const token=localStorage.getItem('admin_token');if(!token)return;
 fetch('/api/admin/predicciones/monitoreo',{headers:{Authorization:'Bearer '+token}})
 .then(async r=>{if(!r.ok)throw Error('Monitoreo no disponible');return r.json()})
 .then(data=>{
  const fuente=data.fuente==='real'?'Ventas reales':'Serie de referencia del modelo';
  if(data.modo!=='evaluado')elem.textContent=`${fuente}: ${data.nota}`;
  else elem.textContent=`${fuente}: ${data.puntos.length} comprobaciones posteriores. Error absoluto medio: Bs ${data.metricas.mae}; sMAPE: ${data.metricas.smape} %. No es una garantía de resultados futuros.`;
 }).catch(e=>elem.textContent=e.message);
})();
