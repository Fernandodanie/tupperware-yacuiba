'use strict'
// Límite de intentos de recuperación de cuenta por IP y teléfono.
// Ventana de 15 minutos, máximo 5 intentos fallidos.
const DURACION_MS = 15 * 60 * 1000
const MAX_INTENTOS = 5
const intentos = new Map()

function claveIntento(req) {
  const ip = req.ip || req.socket?.remoteAddress || 'desconocida'
  const telefono = String(req.body?.telefono || '').replace(/\D/g, '').slice(0, 15)
  return `recup:${ip}:${telefono}`
}

function entrada(req) {
  const key = claveIntento(req)
  const now = Date.now()
  if (intentos.size > 5000) {
    for (const [k, v] of intentos) {
      if (v.expiresAt <= now) intentos.delete(k)
    }
  }
  const anterior = intentos.get(key)
  if (!anterior || anterior.expiresAt <= now) {
    const e = { count: 0, expiresAt: now + DURACION_MS }
    intentos.set(key, e)
    return e
  }
  return anterior
}

function limitarRecuperacion(req, res, next) {
  const e = entrada(req)
  if (e.count >= MAX_INTENTOS) {
    const esperaSegundos = Math.max(1, Math.ceil((e.expiresAt - Date.now()) / 1000))
    res.set('Retry-After', String(esperaSegundos))
    return res.status(429).json({
      error: 'Demasiados intentos fallidos. Intenta nuevamente en 15 minutos.'
    })
  }
  next()
}

function registrarFalloRecuperacion(req) {
  entrada(req).count += 1
}

function reiniciarIntentosRecuperacion(req) {
  intentos.delete(claveIntento(req))
}

module.exports = {
  limitarRecuperacion,
  registrarFalloRecuperacion,
  reiniciarIntentosRecuperacion,
  intentos,
  MAX_INTENTOS,
  DURACION_MS
}
