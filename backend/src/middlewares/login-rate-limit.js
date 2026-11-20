// Límite de intentos por IP y teléfono, ventana fija de 15 minutos.
// En despliegues con múltiples réplicas, usar almacenamiento compartido (Redis).
const DURACION_MS = 15 * 60 * 1000
const MAX_INTENTOS = 10
const intentos = new Map()

function claveIntento(req) {
  const ip = req.ip || req.socket?.remoteAddress || 'desconocida'
  const telefono = String(req.body?.telefono || '').replace(/\D/g, '').slice(0, 15)
  return `${ip}:${telefono}`
}
function entrada(req) {
  const key = claveIntento(req)
  const now = Date.now()
  if (intentos.size > 5000) for (const [k,v] of intentos) if (v.expiresAt <= now) intentos.delete(k)
  const anterior = intentos.get(key)
  if (!anterior || anterior.expiresAt <= now) {
    const e = { count: 0, expiresAt: now + DURACION_MS }
    intentos.set(key,e)
    return e
  }
  return anterior
}
function limitarLogin(req, res, next) {
  const e = entrada(req)
  if (e.count >= MAX_INTENTOS) {
    res.set('Retry-After', String(Math.max(1, Math.ceil((e.expiresAt - Date.now()) / 1000))))
    return res.status(429).json({ error: 'Demasiados intentos. Intenta nuevamente en 15 minutos.' })
  }
  next()
}
function registrarFallo(req) { entrada(req).count += 1 }
function reiniciarIntentos(req) { intentos.delete(claveIntento(req)) }
module.exports = { limitarLogin, registrarFallo, reiniciarIntentos, intentos, MAX_INTENTOS, DURACION_MS }
