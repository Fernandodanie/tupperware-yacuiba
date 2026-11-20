// Pruebas adicionales: teléfono inexistente usa bcrypt; tasa solo cuenta fallos.
process.env.NODE_ENV='test'
process.env.JWT_SECRET=process.env.JWT_SECRET||'clave-segura-administrador-32-bytes'
process.env.CLIENTE_JWT_SECRET=process.env.CLIENTE_JWT_SECRET||'clave-segura-clientes-de-32-bytes'
const test=require('node:test')
const assert=require('node:assert/strict')
const bcrypt=require('bcryptjs')
const supertest=require('supertest')
const app=require('../src/app')
const {users}=require('../src/modules/auth/test-store')
const {intentos}=require('../src/middlewares/login-rate-limit')

test('Teléfono desconocido ejecuta bcrypt en vez de terminar inmediatamente', async ()=>{
  const original=bcrypt.compare
  let comparaciones=0
  bcrypt.compare=async(...args)=>{comparaciones++;return original(...args)}
  try {
    const r=await supertest(app).post('/api/auth/admin/login')
      .send({telefono:'99112233',password:'contraseña-falsa'})
    assert.equal(r.status,401)
    assert.equal(comparaciones,1)
  }finally{bcrypt.compare=original}
})

test('Solo los fallos suman; un éxito reinicia la clave IP+teléfono', async()=>{
  intentos.clear()
  users.set(9999,{id:9999,telefono:'98881122',nombre:'QA',rol:'ADMIN',password:await bcrypt.hash('ClaveSegura123456',10)})
  const ip='192.0.2.47'
  app.set('trust proxy',1)
  try{
    const request=()=>supertest(app).post('/api/auth/admin/login').set('X-Forwarded-For',ip)
    assert.equal((await request().send({telefono:'98881122',password:'incorrecta'})).status,401)
    assert.equal((await request().send({telefono:'98881122',password:'incorrecta'})).status,401)
    assert.equal(intentos.get(ip+':98881122').count,2)
    assert.equal((await request().send({telefono:'98881122',password:'ClaveSegura123456'})).status,200)
    assert.equal(intentos.has(ip+':98881122'),false)
    for(let i=0;i<10;i++)assert.equal((await request().send({telefono:'98881122',password:'incorrecta'})).status,401)
    assert.equal((await request().send({telefono:'98881122',password:'incorrecta'})).status,429)
  }finally{users.delete(9999);intentos.clear();app.set('trust proxy',false)}
})
