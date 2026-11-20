const test = require('node:test')
const assert = require('node:assert/strict')
const { validarClaveSeed } = require('../prisma/validar-clave-seed')

test('rechaza el valor literal del .env.example', () => {
  assert.throws(() => validarClaveSeed('CAMBIAR_PASSWORD_ADMIN_INICIAL'))
})

test('rechaza claves inferiores a 12 caracteres', () => {
  assert.throws(() => validarClaveSeed('P0caClave'))
})

test('rechaza otros marcadores incluso si son largos', () => {
  assert.throws(() => validarClaveSeed('EXAMPLE_PASSWORD_ADMIN_INITIAL'))
})

test('acepta una clave no demostrativa de 12 o más caracteres', () => {
  assert.doesNotThrow(() => validarClaveSeed('EjemploAleaT0rio_2026!'))
})
