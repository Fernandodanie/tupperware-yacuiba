process.env.NODE_ENV='test'
process.env.JWT_SECRET=process.env.JWT_SECRET||'clave-admin-para-tests-32-caracteres'
process.env.CLIENTE_JWT_SECRET=process.env.CLIENTE_JWT_SECRET||'clave-cliente-para-tests-32-caracteres'
const test=require('node:test'),assert=require('node:assert/strict')
const jwt=require('jsonwebtoken'),supertest=require('supertest')
const dbFile=require.resolve('../src/config/database')
require.cache[dbFile]={id:dbFile,filename:dbFile,loaded:true,exports:{logAuditoria:{create:async()=>({id:1})}}}
const app=require('../src/app')
const admin=jwt.sign({id:1,rol:'ADMIN',tipo:'admin'},process.env.JWT_SECRET,{algorithm:'HS256'})
const cliente=jwt.sign({id:2,rol:'CLIENTE',tipo:'cliente'},process.env.CLIENTE_JWT_SECRET,{algorithm:'HS256'})

test('Predicciones exige JWT administrador, y valida parámetros',async()=>{
 assert.equal((await supertest(app).get('/api/admin/predicciones')).status,401)
 assert.equal((await supertest(app).get('/api/admin/predicciones').set('Authorization','Bearer '+cliente)).status,403)
 assert.equal((await supertest(app).get('/api/admin/predicciones?horizonte=25').set('Authorization','Bearer '+admin)).status,400)
 assert.equal((await supertest(app).get('/api/admin/predicciones?agrupar_por=usuario').set('Authorization','Bearer '+admin)).status,400)
})
test('ML inaccesible devuelve 503 sin afectar /api/health',async()=>{
 const old=global.fetch
 global.fetch=async()=>{throw Error('offline')}
 try{
  assert.equal((await supertest(app).get('/api/admin/predicciones?horizonte=6').set('Authorization','Bearer '+admin)).status,503)
  assert.equal((await supertest(app).post('/api/admin/predicciones/reentrenar').set('Authorization','Bearer '+admin)).status,503)
  assert.equal((await supertest(app).get('/api/health')).status,200)
 }finally{global.fetch=old}
})
test('Proxy envía contrato a ML cuando está disponible',async()=>{
 const old=global.fetch;let sent
 global.fetch=async(_url,options)=>{
  sent=JSON.parse(options.body)
  return {ok:true,json:async()=>({predicciones:[],metricas:{smape:12}})}
 }
 try{
  const r=await supertest(app).get('/api/admin/predicciones?horizonte=3&agrupar_por=categoria').set('Authorization','Bearer '+admin)
  assert.equal(r.status,200)
  assert.deepEqual(sent,{horizonte_meses:3,agrupar_por:'categoria'})
 }finally{global.fetch=old}
})
