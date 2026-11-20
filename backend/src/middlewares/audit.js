const { registrarAuditoria } = require('../modules/auditoria/auditoria.service')

function setAuditContext(req, { action, entity, detail, metadata, usuarioId, usuarioNombre }) {
  req.__auditAction = action
  req.__auditEntity = entity
  req.__auditDetail = detail
  req.__auditMetadata = metadata
  req.__auditUsuarioId = usuarioId
  req.__auditUsuarioNombre = usuarioNombre
}

async function auditMiddleware(req, res, next) {
  const originalJson = res.json.bind(res)
  const originalSend = res.send.bind(res)
  let finalized = false

  const finalize = async () => {
    if (finalized) return
    finalized = true

    try {
      const action = req.__auditAction
      const entity = req.__auditEntity
      const detail = req.__auditDetail
      const metadata = req.__auditMetadata

      if (!action) return

      await registrarAuditoria({
        req,
        accion: action,
        entidad: entity,
        detalle: detail,
        metadata,
        usuarioId: req.__auditUsuarioId,
        usuarioNombre: req.__auditUsuarioNombre
      })
    } catch (error) {
      console.error('Error en middleware de auditoría:', error)
    }
  }

  res.json = function json(body) {
    res.locals.__auditBody = body
    if (!req.__auditAction) {
      return originalJson(body)
    }

    return Promise.resolve(finalize()).then(() => originalJson(body)).catch(() => originalJson(body))
  }

  res.send = function send(body) {
    res.locals.__auditBody = body
    if (!req.__auditAction) {
      return originalSend(body)
    }

    return Promise.resolve(finalize()).then(() => originalSend(body)).catch(() => originalSend(body))
  }

  next()
}

module.exports = auditMiddleware
module.exports.setAuditContext = setAuditContext
