const prisma = require('../../config/database')

const SENSITIVE_KEYS = ['password', 'token', 'authorization', 'jwt', 'secret', 'hash']

function sanitizeForLog(value, depth = 0) {
  if (depth > 3) return '[REDACTED]'

  if (Array.isArray(value)) {
    return value.map(item => sanitizeForLog(item, depth + 1))
  }

  if (value && typeof value === 'object') {
    const sanitized = {}
    for (const [key, propValue] of Object.entries(value)) {
      if (SENSITIVE_KEYS.some(field => key.toLowerCase().includes(field))) {
        sanitized[key] = '[REDACTED]'
      } else {
        sanitized[key] = sanitizeForLog(propValue, depth + 1)
      }
    }
    return sanitized
  }

  if (typeof value === 'string') {
    return value
      .replace(/Bearer\s+[A-Za-z0-9\-_.]+/gi, 'Bearer [REDACTED]')
      .replace(/\b[A-Za-z0-9_-]{20,}\b/g, '[REDACTED]')
  }

  return value
}

async function registrarAuditoria({ req, accion, entidad, detalle, usuarioId, usuarioNombre, metadata }) {
  try {
    const safeMetadata = sanitizeForLog(metadata)
    const payload = {
      accion,
      entidad,
      detalle: detalle || 'Sin detalle',
      usuarioId: usuarioId ?? req?.usuario?.id ?? null,
      usuarioNombre: usuarioNombre ?? req?.usuario?.nombre ?? null,
      metadata: safeMetadata ? JSON.stringify(safeMetadata) : null
    }

    return await prisma.logAuditoria.create({ data: payload })
  } catch (error) {
    console.error('Error al registrar auditoría:', error)
    return null
  }
}

async function listarAuditoria({ tipoAccion, desde, hasta } = {}) {
  const where = {}

  if (tipoAccion) {
    where.accion = tipoAccion
  }

  if (desde || hasta) {
    where.fechaHora = {}
    if (desde) {
      where.fechaHora.gte = new Date(desde)
    }
    if (hasta) {
      where.fechaHora.lte = new Date(hasta)
    }
  }

  return prisma.logAuditoria.findMany({
    where,
    orderBy: { fechaHora: 'desc' },
    take: 100
  })
}

module.exports = { registrarAuditoria, listarAuditoria }
