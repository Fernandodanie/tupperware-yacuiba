const jwt = require('jsonwebtoken')
const prisma = require('../config/database')

// Las claves de administrador y de cliente son independientes por diseño.
// Nunca se acepta un token firmado con la clave de cliente como administrador.
async function verifyToken(req, res, next) {
  const header = req.headers.authorization || ''
  const token = header.startsWith('Bearer ') ? header.slice(7) : null
  if (!token) return res.status(401).json({ error: 'Token requerido' })

  const adminSecret = process.env.JWT_SECRET
  const clienteSecret = process.env.CLIENTE_JWT_SECRET
  if (!adminSecret || !clienteSecret || adminSecret === clienteSecret) {
    return res.status(503).json({ error: 'Autenticación no configurada' })
  }

  const intentos = [
    { secreto: adminSecret, rol: 'ADMIN', tipo: 'admin' },
    { secreto: clienteSecret, rol: 'CLIENTE', tipo: 'cliente' }
  ]
  for (const { secreto, rol, tipo } of intentos) {
    try {
      const payload = jwt.verify(token, secreto, { algorithms: ['HS256'] })
      if (payload && payload.rol === rol && payload.tipo === tipo) {
        if (rol === 'CLIENTE' && payload.tokenVersion !== undefined) {
          if (process.env.NODE_ENV === 'test') {
            const { users } = require('../modules/auth/test-store')
            const u = users.get(payload.id)
            if (u && (u.tokenVersion || 1) !== payload.tokenVersion) {
              return res.status(401).json({ error: 'Sesión invalidada. Inicia sesión nuevamente' })
            }
          } else {
            try {
              const u = await prisma.usuario.findUnique({
                where: { id: payload.id },
                select: { tokenVersion: true }
              })
              if (u && (u.tokenVersion || 1) !== payload.tokenVersion) {
                return res.status(401).json({ error: 'Sesión invalidada. Inicia sesión nuevamente' })
              }
            } catch (dbErr) {
              console.error('Error verificando tokenVersion:', dbErr.message)
            }
          }
        }
        req.usuario = payload
        return next()
      }
    } catch (_) {
      // El siguiente intento usa únicamente la otra clave válida.
    }
  }
  return res.status(401).json({ error: 'Token inválido o expirado' })
}

function requireRole(...roles) {
  return (req, res, next) => {
    if (!req.usuario || !roles.includes(req.usuario.rol)) {
      return res.status(403).json({ error: 'Acceso denegado' })
    }
    next()
  }
}

module.exports = { verifyToken, requireRole }
