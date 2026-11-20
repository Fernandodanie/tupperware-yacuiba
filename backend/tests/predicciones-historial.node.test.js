/* Pruebas sin dependencias externas: carga el módulo REAL de rutas con mocks de transporte. */
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs')
const vm=require('node:vm'),path=require('node:path')
const target=path.join(__dirname,'../src/modules/predicciones/predicciones.routes.js')
function makeRouter(){
  const methods={GET:new Map(),POST:new Map()},middleware=[]
  const router={use:(...fns)=>middleware.push(...fns),get:(p,f)=>methods.GET.set(p,f),post:(p,f)=>methods.POST.set(p,f)}
  const fakeExpress={Router:()=>router}
  const auth={verifyToken:(req,res,next)=>req.headers.authorization==='Bearer ADMIN'?(req.usuario={rol:'ADMIN'},next()):res.status(401).json({error:'No autorizado'}),
    requireRole:()=> (req,res,next)=>req.usuario?.rol==='ADMIN'?next():res.status(403).json({error:'Acceso denegado'})}
  const fakeModule={exports:{}}
  let fetchStub=async()=>({ok:true,json:async()=>({})})
  const context={module:fakeModule,exports:fakeModule.exports,URLSearchParams,AbortSignal,
    process:{env:{ML_SERVICE_URL:'http://ml.test:8000',ML_INTERNAL_TOKEN:'token-privado'}},
    fetch:(...args)=>fetchStub(...args),
    require:name=>name==='express'?fakeExpress:name==='../../middlewares/auth'?auth:require(name)}
  vm.runInNewContext(fs.readFileSync(target,'utf8'),context,{filename:target})
  async function request(method,requestPath,authorization='Bearer ADMIN'){
    let code=200,value,done=false
    const u=new URL(requestPath,'http://localhost')
    const req={headers:{authorization},query:Object.fromEntries(u.searchParams),body:{}}
    const res={status(n){code=n;return this},json(d){value=d;done=true;return this}}
    const stack=[...middleware,methods[method].get(u.pathname)]
    if(!stack.at(-1))throw Error('Ruta faltante '+u.pathname)
    for(const f of stack){
      if(done)break
      let proceed=false
      const result=f(req,res,()=>{proceed=true})
      if(result?.then)await result
      if(!proceed && !done)throw Error('Middleware no finalizó')
    }
    return {code,value}
  }
  return {request,setFetch:f=>fetchStub=f}
}
test('Historial requiere ADMIN y valida grupo',async()=>{
  const r=makeRouter()
  assert.equal((await r.request('GET','/historial','Bearer incorrecto')).code,401)
  assert.equal((await r.request('GET','/historial?agrupar_por=desconocido')).code,400)
})
test('Historial usa GET de ML, responde JSON, sin token interno',async()=>{
  const r=makeRouter();let call
  r.setFetch(async (url,opts)=>{call={url,opts};return {ok:true,json:async()=>({fuente:'real',serie:[{periodo:'2026-10',grupo:'total',ventas_bs:120}]})}})
  const res=await r.request('GET','/historial?agrupar_por=total')
  assert.equal(res.code,200);assert.equal(res.value.serie.length,1)
  assert.match(call.url,/\/history\?agrupar_por=total$/)
  assert.equal(call.opts.method,'GET')
  assert.equal(call.opts.body,undefined)
  assert.equal(call.opts.headers['X-Internal-Token'],undefined)
})
test('Servicio ML apagado devuelve 503 sin revelar detalles',async()=>{
  const r=makeRouter()
  r.setFetch(async()=>{throw Error('Secreto de prueba no divulgar')})
  const res=await r.request('GET','/historial')
  assert.equal(res.code,503)
  assert.doesNotMatch(res.value.error,/Secreto de prueba/)
})
test('Proxy existente de predicción y reentrenamiento conservado',async()=>{
  const r=makeRouter();let sent
  r.setFetch(async (url,opts)=>{sent={url,opts};return {ok:true,json:async()=>({version_modelo:'test'})}})
  assert.equal((await r.request('GET','/?horizonte=2&agrupar_por=total')).code,200)
  assert.equal(sent.opts.method,'POST');assert.deepEqual(JSON.parse(sent.opts.body),{horizonte_meses:2,agrupar_por:'total'})
  assert.equal((await r.request('POST','/reentrenar')).code,200)
  assert.equal(sent.opts.headers['X-Internal-Token'],'token-privado')
})
