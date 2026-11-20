// Middleware de mismo origen por defecto y lista opcional CORS_ORIGIN.
// Mismo origen por defecto. La lista CORS_ORIGIN solo amplía los orígenes autorizados.
const origenesAdicionales = (process.env.CORS_ORIGIN || '').split(',').map(x => x.trim()).filter(Boolean)
function controlarOrigen(req, res, next) {
  const origen = req.get('origin')
  if (!origen) return next() // Peticiones de servidores y CLI sin cabecera Origin.
  let mismoOrigen = false
  try {
    const url = new URL(origen)
    const host = req.get('host')
    const protocolo = req.protocol
    mismoOrigen = url.host === host && url.protocol === protocolo + ':'
  } catch { return res.status(403).json({ error: 'Origen no permitido' }) }
  if (!mismoOrigen && !origenesAdicionales.includes(origen)) {
    return res.status(403).json({ error: 'Origen no permitido' })
  }
  if (!mismoOrigen) {
    res.setHeader('Access-Control-Allow-Origin', origen)
    res.setHeader('Access-Control-Allow-Methods', 'GET,HEAD,POST,PUT,PATCH,DELETE,OPTIONS')
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type,Authorization')
    res.setHeader('Vary', 'Origin')
  }
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
}

module.exports = { controlarOrigen }
