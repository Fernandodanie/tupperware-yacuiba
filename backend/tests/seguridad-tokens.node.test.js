const { test } = require('node:test')
const assert = require('node:assert/strict')
const jwt = require('jsonwebtoken')
const { verifyToken, requireRole } = require('../src/middlewares/auth')

// Claves exclusivamente de pruebas; no se conectan a base de datos.
process.env.JWT_SECRET = 'ADMIN_CLAVE_UNICAMENTE_PARA_TEST_LOCAL_000001'
process.env.CLIENTE_JWT_SECRET = 'CLIENTE_CLAVE_UNICAMENTE_PARA_TEST_LOCAL_000002'

function firmar(tipo, rol, clave) {
  return jwt.sign({ id: 123, nombre: 'Prueba', rol, tipo }, clave, { algorithm: 'HS256' })
}

function request(token) {
  return new Promise(resolve => {
    const req = { headers: token ? { authorization: `Bearer ${token}` } : {} }
    const res = {
      status(codigo) { this.codigo = codigo; return this },
      json(_) { resolve({ codigo: this.codigo }) }
    }
    verifyToken(req, res, () => resolve({ codigo: 200, req }))
  })
}

test('Token cliente legítimo funciona, pero no tiene rol admin', async () => {
  const token = firmar('cliente', 'CLIENTE', process.env.CLIENTE_JWT_SECRET)
  const { codigo, req } = await request(token)
  assert.equal(codigo, 200)
  const codigoRol = await new Promise(resolve => {
    requireRole('ADMIN')(req, { status(c) { this.c = c; return this }, json() { resolve(this.c) } }, () => resolve(200))
  })
  assert.equal(codigoRol, 403)
})

test('Token de cliente falsificado como admin es rechazado', async () => {
  const token = firmar('admin', 'ADMIN', process.env.CLIENTE_JWT_SECRET)
  assert.equal((await request(token)).codigo, 401)
})

test('Token cliente firmado con la clave admin se rechaza', async () => {
  const token = firmar('cliente', 'CLIENTE', process.env.JWT_SECRET)
  assert.equal((await request(token)).codigo, 401)
})

test('Token admin con clave admin y tipo correcto es válido', async () => {
  const token = firmar('admin', 'ADMIN', process.env.JWT_SECRET)
  const { codigo, req } = await request(token)
  assert.equal(codigo, 200)
  assert.equal(req.usuario.rol, 'ADMIN')
})

test('Sin token devuelve 401', async () => {
  assert.equal((await request()).codigo, 401)
})
