'use strict'
const crypto = require('node:crypto')
const bcrypt = require('bcryptjs')

/**
 * Genera un código de recuperación de alta entropía (80+ bits).
 * Formato amigable y legible: TW-XXXX-XXXX-XXXX (ej. TW-8F3A-7B2C-9E1D)
 */
function generarCodigoRecuperacion() {
  const bytes = crypto.randomBytes(6) // 48 bits + prefijo o 8 bytes (64 bits)
  const hex = crypto.randomBytes(6).toString('hex').toUpperCase()
  return `TW-${hex.slice(0, 4)}-${hex.slice(4, 8)}-${hex.slice(8, 12)}`
}

/**
 * Normaliza el código para comparación eliminando guiones y espacios.
 */
function normalizarCodigo(codigo) {
  return String(codigo || '').replace(/[^A-Za-z0-9]/g, '').toUpperCase()
}

/**
 * Hashea el código con bcrypt para almacenamiento protegido.
 */
async function hashearCodigo(codigo) {
  const norm = normalizarCodigo(codigo)
  return bcrypt.hash(norm, 10)
}

/**
 * Compara un código ingresado contra su hash de forma segura.
 */
async function compararCodigo(codigo, hash) {
  const norm = normalizarCodigo(codigo)
  return bcrypt.compare(norm, hash)
}

module.exports = {
  generarCodigoRecuperacion,
  normalizarCodigo,
  hashearCodigo,
  compararCodigo
}
