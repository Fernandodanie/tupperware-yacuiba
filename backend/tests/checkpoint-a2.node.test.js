/** Pruebas del Checkpoint A.2 sin motor Prisma ni datos privados. */
const test = require('node:test')
const assert = require('node:assert/strict')
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const supertest = require('supertest')

process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'ADMIN_A2_SECRETO_SOLO_PARA_PRUEBAS_2026'
process.env.CLIENTE_JWT_SECRET = 'CLIENTE_A2_SECRETO_INDEPENDIENTE_2026'
const dbFile = require.resolve('../src/config/database')
const registros = []
require.cache[dbFile] = {
  id: dbFile, filename: dbFile, loaded: true,
  exports: { logAuditoria: { create: async ({data}) => { registros.push(data); return { id: registros.length, ...data } } } }
}
const { users } = require('../src/modules/auth/test-store')
const { intentos, MAX_INTENTOS } = require('../src/middlewares/login-rate-limit')
const app = require('../src/app')

const CLAVE_ADMIN = 'ClaveAdministrador2026!'
const CLAVE_CLIENTE = 'ClaveClienteSegura2026!'
async function setup() {
  users.clear(); registros.length = 0; intentos.clear()
  users.set(81, { id: 81, nombre: 'Administrador simulado', telefono: '89000281', rol: 'ADMIN', password: await bcrypt.hash(CLAVE_ADMIN, 4) })
  users.set(82, { id: 82, nombre: 'Cliente simulado', telefono: '89000282', rol: 'CLIENTE', password: await bcrypt.hash(CLAVE_CLIENTE, 4) })
}

// Mantener pruebas sin paralelismo: comparten explícitamente mapa y auditoría de prueba.
test('Login por rol: éxito correcto y cruce de roles con mensaje indistinguible', async () => {
  await setup()
  const correctoAdmin = await supertest(app).post('/api/auth/admin/login').send({ telefono: '89000281', password: CLAVE_ADMIN })
  assert.equal(correctoAdmin.status, 200)
  assert.equal(correctoAdmin.body.usuario.rol, 'ADMIN')
  assert.equal(jwt.verify(correctoAdmin.body.token, process.env.JWT_SECRET).tipo, 'admin')
  assert.equal((await supertest(app).get('/api/auth/sesion').set('Authorization', `Bearer ${correctoAdmin.body.token}`)).status, 200)
  const correctoCliente = await supertest(app).post('/api/auth/cliente/login').send({ telefono: '89000282', password: CLAVE_CLIENTE })
  assert.equal(correctoCliente.status, 200)
  assert.equal(jwt.verify(correctoCliente.body.token, process.env.CLIENTE_JWT_SECRET).tipo, 'cliente')
  assert.equal((await supertest(app).get('/api/auth/sesion').set('Authorization', `Bearer ${correctoCliente.body.token}`)).status, 403)
  const cruceCliente = await supertest(app).post('/api/auth/cliente/login').send({ telefono: '89000281', password: CLAVE_ADMIN })
  const cruceAdmin = await supertest(app).post('/api/auth/admin/login').send({ telefono: '89000282', password: CLAVE_CLIENTE })
  const invalida = await supertest(app).post('/api/auth/admin/login').send({ telefono: '89000281', password: 'ClaveIncorrecta' })
  for (const r of [cruceAdmin, cruceCliente, invalida]) {
    assert.equal(r.status, 401)
    assert.equal(r.body.error, 'Credenciales inválidas')
    assert.equal(r.body.token, undefined)
  }
  assert.equal((await supertest(app).post('/api/auth/login').send({ telefono:'89000281',password:CLAVE_ADMIN })).status,410)
})

test('Auditoría guarda identidad de éxito y teléfono enmascarado en los fallos', async () => {
  await setup()
  await supertest(app).post('/api/auth/admin/login').send({ telefono:'89000281',password:CLAVE_ADMIN })
  await supertest(app).post('/api/auth/cliente/login').send({ telefono:'89000282',password:'Mal' })
  assert.equal(registros.length, 2)
  assert.equal(registros[0].accion, 'LOGIN_EXITOSO')
  assert.equal(registros[0].usuarioId, 81)
  assert.equal(registros[0].usuarioNombre, 'Administrador simulado')
  assert.equal(JSON.parse(registros[0].metadata).tipoSesion, 'admin')
  assert.equal(registros[1].accion, 'LOGIN_FALLIDO')
  assert.equal(registros[1].usuarioId, null)
  const metadata = JSON.parse(registros[1].metadata)
  assert.equal(metadata.tipoSesion, 'cliente')
  assert.equal(metadata.telefonoEnmascarado, '******82')
  assert.ok(!JSON.stringify(registros).includes(CLAVE_ADMIN))
  assert.ok(!JSON.stringify(registros).includes('89000282'))
})

test('Límite: 10 intentos por teléfono e IP en 15 minutos, compartido entre ambos endpoints', async () => {
  await setup()
  const secuencia=[]
  for(let i=0;i<MAX_INTENTOS;i++) {
    const ruta = i%2===0 ? '/api/auth/admin/login' : '/api/auth/cliente/login'
    const r = await supertest(app).post(ruta).send({telefono:'89000281',password:'incorrecta'})
    secuencia.push(r.status)
  }
  assert.deepEqual(secuencia,Array(MAX_INTENTOS).fill(401))
  const bloqueada = await supertest(app).post('/api/auth/admin/login').send({telefono:'89000281',password:CLAVE_ADMIN})
  assert.equal(bloqueada.status,429)
  assert.ok(Number(bloqueada.headers['retry-after']) > 0)
  assert.equal(registros.length,MAX_INTENTOS)
  const otroTelefono = await supertest(app).post('/api/auth/cliente/login').send({telefono:'89000282',password:CLAVE_CLIENTE})
  assert.equal(otroTelefono.status,200)
})

test('Máscara de teléfono oculta cifras y contraseña no queda registrada', () => {
  const { ocultarTelefono } = require('../src/modules/auth/auth.controller')
  assert.equal(ocultarTelefono('789456123'), '*******23')
  assert.equal(ocultarTelefono('abc'), '***')
})

test('La ventana de bloqueo expira y el mismo teléfono desde otra IP usa contador separado', async () => {
  await setup()
  app.set('trust proxy', 1)
  const original = Date.now
  const base = original()
  try {
    Date.now = () => base
    for(let i=0;i<MAX_INTENTOS;i++) {
      const r=await supertest(app).post('/api/auth/admin/login').set('X-Forwarded-For','192.0.2.10')
        .send({telefono:'89000281', password:'incorrecta'})
      assert.equal(r.status,401)
    }
    assert.equal((await supertest(app).post('/api/auth/admin/login').set('X-Forwarded-For','192.0.2.10')
      .send({telefono:'89000281',password:'incorrecta'})).status,429)
    assert.equal((await supertest(app).post('/api/auth/admin/login').set('X-Forwarded-For','192.0.2.20')
      .send({telefono:'89000281',password:'incorrecta'})).status,401)
    Date.now=()=>base+15*60*1000+1
    assert.equal((await supertest(app).post('/api/auth/admin/login').set('X-Forwarded-For','192.0.2.10')
      .send({telefono:'89000281',password:'incorrecta'})).status,401)
  } finally { Date.now=original; app.set('trust proxy', false) }
})

test('Solo admin consulta sus credenciales y las seis guardias usan admin_token', async () => {
  const fs=require('node:fs')
  const path=require('node:path')
  const base=path.resolve(__dirname,'../../frontend/admin')
  const paginas=fs.readdirSync(base).filter(f=>f.endsWith('.html'))
  assert.equal(paginas.length,7)
  for(const archivo of paginas) {
    const html=fs.readFileSync(path.join(base,archivo),'utf8')
    if (archivo==='predicciones.html') {
      assert.match(fs.readFileSync(path.join(base,'../js/predicciones.js'),'utf8'),/localStorage\.getItem\('admin_token'\)/)
      continue
    }
    assert.match(html,/localStorage\.getItem\('admin_token'\)/)
    assert.match(html,/localStorage\.getItem\('admin_rol'\)/)
    assert.doesNotMatch(html,/localStorage\.(getItem|removeItem|setItem)\(['"](?:token|rol)['"]/)
  }
  const login=fs.readFileSync(path.resolve(base,'../login.html'),'utf8')
  assert.match(login,/\/api\/auth\/admin\/login/)
  assert.match(login,/localStorage\.setItem\('admin_token'/)
  assert.match(login,/localStorage\.setItem\('admin_rol'/)
  const cliente=fs.readFileSync(path.resolve(base,'../cliente-login.html'),'utf8')
  assert.doesNotMatch(cliente,/\/admin\/dashboard\.html/)
})
