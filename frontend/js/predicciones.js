/* Panel ML (archivo nuevo del proyecto): datos reales y demo sintética separados. */
(() => {
  const token=localStorage.getItem('admin_token')
  if (!token || localStorage.getItem('admin_rol')!=='ADMIN') {
    window.location.replace('/login.html');return
  }
  const $=id=>document.getElementById(id)
  const fmt=new Intl.NumberFormat('es-BO',{maximumFractionDigits:0})
  $('userName').textContent=localStorage.getItem('admin_nombre')||'Administrador'
  $('cerrarSesion').onclick=()=>{
    ['admin_token','admin_rol','admin_nombre'].forEach(k=>localStorage.removeItem(k))
    window.location.replace('/login.html')
  }
  function svgEl(tag,attrs={},text=''){
    const e=document.createElementNS('http://www.w3.org/2000/svg',tag)
    Object.entries(attrs).forEach(([k,v])=>e.setAttribute(k,String(v)))
    if(text)e.textContent=text
    return e
  }
  async function api(path,opts={}){
    const r=await fetch(path,{...opts,headers:{'Authorization':'Bearer '+token,
      'Content-Type':'application/json'}})
    if(r.status===401||r.status===403){
      ['admin_token','admin_rol','admin_nombre','token'].forEach(k=>localStorage.removeItem(k));
      window.location.replace('/login.html');
      return null;
    }
    if(!r.ok){const d=await r.json().catch(()=>({}));throw new Error(d.error||'Servicio no disponible')}
    return r.json()
  }
  function grafico(id,historial=[],predicciones=[],preliminares=[]){
    const svg=$(id);svg.replaceChildren()
    const past=historial.map(x=>Number(x.ventas_bs))
    const future=predicciones.map(x=>Number(x.ventas_estimadas_bs))
    const draft=preliminares.map(x=>Number(x.ventas_estimadas_bs))
    const forecast=predicciones.length?future:draft
    if(!past.length&&!forecast.length){
      svg.append(svgEl('text',{x:450,y:180,'text-anchor':'middle',fill:'#38485e'},'Sin meses consolidados para mostrar'))
      return
    }
    const all=[...past,...forecast,...predicciones.flatMap(x=>x.intervalo_bs||[])]
    const max=Math.max(1,...all)*1.12
    const totalN=past.length+forecast.length
    const x=i=>55+i*810/Math.max(totalN-1,1)
    const y=v=>333-(v/max)*280
    for(let i=0;i<5;i++){
      const v=max*i/4,yy=y(v)
      svg.append(svgEl('line',{x1:55,y1:yy,x2:870,y2:yy,stroke:'#dce2e9','stroke-width':1}))
      svg.append(svgEl('text',{x:50,y:yy+4,'text-anchor':'end',fill:'#38485e','font-size':13},fmt.format(v)))
    }
    if(predicciones.length){
      const hi=predicciones.map(p=>p.intervalo_bs?.[1]??p.ventas_estimadas_bs)
      const lo=predicciones.map(p=>p.intervalo_bs?.[0]??p.ventas_estimadas_bs)
      const vertices=[...hi.map((v,i)=>`${x(past.length+i)},${y(v)}`),
        ...lo.map((v,i)=>`${x(past.length+i)},${y(v)}`).reverse()]
      svg.append(svgEl('polygon',{points:vertices.join(' '),fill:'#e8501a',opacity:.13}))
    }
    if(past.length)svg.append(svgEl('polyline',{
      points:past.map((v,i)=>`${x(i)},${y(v)}`).join(' '),fill:'none',
      stroke:'#1A2E4A','stroke-width':3}))
    if(forecast.length)svg.append(svgEl('polyline',{
      points:forecast.map((v,i)=>`${x(past.length+i)},${y(v)}`).join(' '),fill:'none',
      stroke:preliminares.length&&!predicciones.length?'#786027':'#A43A12','stroke-width':3,
      'stroke-dasharray':'7 4'}))
    const labels=[...historial.map(x=>x.periodo),
      ...(predicciones.length?predicciones:preliminares).map(x=>x.periodo)]
    labels.forEach((date,i)=>{
      if(i%Math.max(1,Math.ceil(labels.length/7))===0){
        svg.append(svgEl('text',{x:x(i),y:355,fill:'#38485e','font-size':12,
          'text-anchor':'middle'},date))
      }
    })
  }
  function clearForecast(){
    ['metrica-smape','metrica-mae','metrica-baseline','entrenamiento'].forEach(k=>$(k).textContent='—')
    $('temporadas').replaceChildren()
  }
  function historialResumen(data){
    const r=data.resumen||{}
    $('hist-ultimo').textContent=r.ultimo_mes?`${r.ultimo_mes} · Bs ${fmt.format(r.ventas_ultimo_mes_bs)}`:'Sin ventas'
    $('hist-promedio').textContent=`Bs ${fmt.format(r.promedio_mensual_bs||0)}`
    $('hist-mejor').textContent=r.mejor_mes?`${r.mejor_mes} · Bs ${fmt.format(r.mejor_mes_bs)}`:'Sin meses'
    $('hist-restantes').textContent=data.fuente==='real'?`${data.meses_restantes??24} meses`:'Período consolidado'
    $('hist-categorias').replaceChildren()
    for(const c of r.categorias_principales||[]){
      const card=document.createElement('article'),name=document.createElement('small'),value=document.createElement('strong')
      name.textContent=c.categoria;value.textContent='Bs '+fmt.format(c.ventas_bs)
      card.append(name,value);$('hist-categorias').append(card)
    }
  }
  function forecastResumen(data){
    const m=data.metricas||{}
    $('metrica-smape').textContent=m.smape===undefined?'—':'±'+Number(m.smape).toFixed(1)+' %'
    $('metrica-mae').textContent=m.mae===undefined?'—':'Bs '+fmt.format(m.mae)
    $('metrica-baseline').textContent=m.baseline_smape===undefined?'—':Number(m.baseline_smape).toFixed(1)+' %'
    $('entrenamiento').textContent=data.entrenado_en?.slice(0,10)||data.version_modelo||'—'
    $('temporadas').replaceChildren()
    for(const t of data.resumen_temporadas||[]){
      const card=document.createElement('article'),label=document.createElement('small'),value=document.createElement('strong'),diff=document.createElement('span')
      label.textContent=t.temporada.replaceAll('_',' ')
      value.textContent='Bs '+fmt.format(t.ventas_estimadas_bs)
      diff.textContent=(t.vs_promedio_pct>=0?'+':'')+Number(t.vs_promedio_pct).toFixed(1)+' % frente al promedio'
      card.append(label,value,diff);$('temporadas').append(card)
    }
  }
  async function refresh(){
    $('pred-estado').textContent='Cargando historial…'
    clearForecast()
    $('demo-aislada').hidden=true;$('aviso-preliminar').hidden=true
    const g=$('agrupar').value
    let history
    try {history=await api(`/api/admin/predicciones/historial?agrupar_por=${encodeURIComponent(g)}`)}
    catch(e){$('pred-estado').textContent='Historial no disponible: '+e.message;return}
    historialResumen(history)
    const isReal=history.fuente==='real'
    const label=isReal?'Ventas reales':'Histórico consolidado del sistema'
    $('fuente-prediccion').textContent=`Fuente del historial: ${label}. ${history.meses_historial} meses consolidados.`
    $('aviso-sintetico').hidden=isReal
    const names=[...new Set((history.serie||[]).map(x=>x.grupo))]
    const previous=$('categoria').value
    $('categoria-filtro').hidden=g!=='categoria'
    if(g==='categoria'){
      $('categoria').replaceChildren(...names.map(n=>{
        const option=document.createElement('option');option.value=n;option.textContent=n;return option
      }))
      if(names.includes(previous))$('categoria').value=previous
    }
    const selected=g==='categoria'?$('categoria').value:'total'
    const rows=(history.serie||[]).filter(x=>x.grupo===selected)
    const prelim=(history.estimacion_preliminar||[]).filter(x=>x.grupo===selected)
    $('aviso-preliminar').hidden=prelim.length===0
    grafico('grafico',rows,[],prelim)
    if(isReal && history.meses_historial<24){
      $('pred-estado').textContent=`Historial real: ${history.meses_historial} meses completos. Faltan ${history.meses_restantes} meses para activar la predicción validada.`
    } else $('pred-estado').textContent='Historial del negocio disponible.'
    let prediction
    try {prediction=await api(`/api/admin/predicciones?horizonte=${encodeURIComponent($('horizonte').value)}&agrupar_por=${encodeURIComponent(g)}`)}
    catch(e){$('pred-estado').textContent+=' Pronóstico no disponible: '+e.message;return}
    const picks=(prediction.predicciones||[]).filter(x=>x.grupo===selected)
    if(isReal && prediction.fuente==='sintetica'){
      // Proyección complementaria de referencia en gráfico separado
      $('demo-aislada').hidden=false
      grafico('grafico-demo',[],picks,[])
      $('aviso-sintetico').hidden=false
      $('pred-estado').textContent+=' Se muestra una proyección de referencia en un gráfico separado.'
      return
    }
    if(isReal && prediction.fuente!=='real')return
    if(!isReal && prediction.fuente!=='sintetica')return
    if(picks.length){
      grafico('grafico',rows,picks,[])
      $('aviso-preliminar').hidden=true
      forecastResumen(prediction)
      $('pred-estado').textContent=`Fuente: ${label}. Pronóstico disponible hasta ${picks.at(-1).periodo}.`
    }
  }
  $('horizonte').onchange=refresh;$('agrupar').onchange=refresh;$('categoria').onchange=refresh
  $('reentrenar').onclick=async()=>{
    const b=$('reentrenar');b.disabled=true;b.textContent='Reentrenando…'
    try{await api('/api/admin/predicciones/reentrenar',{method:'POST',body:'{}'});await refresh()}
    catch(e){$('pred-estado').textContent='Reentrenamiento no disponible: '+e.message}
    finally{b.disabled=false;b.textContent='Reentrenar modelo'}
  }
  const logoutBtn=$('logoutBtn')||$('cerrarSesion')
  if(logoutBtn){
    logoutBtn.addEventListener('click',()=>{
      localStorage.removeItem('admin_token')
      localStorage.removeItem('admin_rol')
      localStorage.removeItem('admin_nombre')
      window.location.href='/login.html'
    })
  }
  refresh()
})()
