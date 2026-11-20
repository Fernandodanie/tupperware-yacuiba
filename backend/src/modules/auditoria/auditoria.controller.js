const { listarAuditoria } = require('./auditoria.service')

async function obtenerLogsAdmin(req, res) {
  try {
    const { tipoAccion, desde, hasta } = req.query
    const logs = await listarAuditoria({ tipoAccion, desde, hasta })
    res.json(logs)
  } catch (error) {
    console.error('Error al listar auditoría:', error)
    res.status(500).json({ error: 'Error al obtener los registros de auditoría' })
  }
}

module.exports = { obtenerLogsAdmin }
