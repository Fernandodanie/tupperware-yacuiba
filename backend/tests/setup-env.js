// Evitar ejecutar pruebas con datos reales o la base de producción.
const url = process.env.TEST_DATABASE_URL
if (!url || !/^postgres(?:ql)?:\/\//.test(url)) {
  throw new Error('TEST_DATABASE_URL debe apuntar a una base PostgreSQL dedicada exclusivamente a pruebas')
}
const database = new URL(url).pathname.slice(1)
if (!/^tupperware_test(?:_|$)/.test(database)) {
  throw new Error('La base de pruebas debe comenzar por tupperware_test; no usar bases de negocio')
}
process.env.DATABASE_URL = url
process.env.NODE_ENV = 'test'
process.env.JWT_SECRET = 'SOLO_PRUEBAS_ADMIN_12345678901234567890123456789'
process.env.CLIENTE_JWT_SECRET = 'SOLO_PRUEBAS_CLIENTE_12345678901234567890123456789'
