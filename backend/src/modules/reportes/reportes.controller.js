const { obtenerReporteVentas, obtenerReporteVentasCompleto } = require('./reportes.service')
const { buildPdfBuffer, buildExcelBuffer, escapeFilename } = require('./exporters')

async function getVentasReport(req, res) {
  try {
    const { desde, hasta, categoriaId } = req.query
    const data = await obtenerReporteVentas({ desde, hasta, categoriaId })
    res.json(data)
  } catch (error) {
    console.error('Error en getVentasReport:', error)
    const status = error.message && /inválida|categoriaId/i.test(error.message) ? 400 : 500
    res.status(status).json({ error: error.message || 'Error al generar el reporte de ventas' })
  }
}

async function exportarVentasReport(req, res) {
  try {
    const { desde, hasta, categoriaId, formato = 'pdf' } = req.query
    const normalizedFormato = String(formato).toLowerCase()

    if (!['pdf', 'excel'].includes(normalizedFormato)) {
      return res.status(400).json({ error: 'formato inválido. Usa pdf o excel' })
    }

    const data = await obtenerReporteVentasCompleto({ desde, hasta, categoriaId })
    const filename = `${escapeFilename(`reporte-ventas-${normalizedFormato}`)}-${Date.now()}.${normalizedFormato === 'pdf' ? 'pdf' : 'xlsx'}`

    if (normalizedFormato === 'excel') {
      const buffer = await buildExcelBuffer(data)
      res.setHeader('Content-Type', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet')
      res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
      res.setHeader('Content-Length', buffer.length)
      res.setHeader('Cache-Control', 'no-store')
      return res.end(buffer)
    }

    const buffer = await buildPdfBuffer(data)
    res.setHeader('Content-Type', 'application/pdf')
    res.setHeader('Content-Disposition', `attachment; filename="${filename}"`)
    res.setHeader('Content-Length', buffer.length)
    res.setHeader('Cache-Control', 'no-store')
    return res.end(buffer)
  } catch (error) {
    console.error('Error en exportarVentasReport:', error)
    const status = error.message && /inválida|categoriaId|formato/i.test(error.message) ? 400 : 500
    res.status(status).json({ error: error.message || 'Error al exportar el reporte de ventas' })
  }
}

module.exports = { getVentasReport, exportarVentasReport }
