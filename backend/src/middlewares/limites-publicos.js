// Límites en memoria para una sola instancia. En despliegues con réplicas usar Redis.
const buckets = new Map()
const CONFIG = {
  registro: { max: process.env.NODE_ENV === 'production' ? 5 : 100, ventana: 60 * 60 * 1000 },
  subida: { max: 20, ventana: 15 * 60 * 1000 }
}
function crearLimitador(tipo, ahora = () => Date.now()) {
  const { max, ventana } = CONFIG[tipo]
  return function (req, res, next) {
    const tiempo = ahora()
    if (buckets.size > 5000) for (const [k, v] of buckets) if (v.hasta <= tiempo) buckets.delete(k)
    // Impedir crecimiento sin límite ante IPs falsificadas o distribuidas.
    while (buckets.size > 10000) buckets.delete(buckets.keys().next().value)
    const clave = `${tipo}:${req.ip || req.socket?.remoteAddress || 'desconocida'}`
    let entrada = buckets.get(clave)
    if (!entrada || entrada.hasta <= tiempo) {
      entrada = { cantidad: 0, hasta: tiempo + ventana }
      buckets.set(clave, entrada)
    }
    if (entrada.cantidad >= max) {
      res.set('Retry-After', String(Math.max(1, Math.ceil((entrada.hasta - tiempo) / 1000))))
      return res.status(429).json({ error: 'Demasiados intentos. Intenta nuevamente más tarde.' })
    }
    entrada.cantidad += 1
    next()
  }
}
module.exports = { limitarRegistro: crearLimitador('registro'), limitarSubida: crearLimitador('subida'), crearLimitador, buckets, CONFIG }
