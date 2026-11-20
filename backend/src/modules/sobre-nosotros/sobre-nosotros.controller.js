const { limpiarSubidas, eliminarImagenLocal } = require('../../services/imagen-archivo')
const { setAuditContext } = require('../../middlewares/audit')
const { obtenerSobreNosotros, actualizarSobreNosotros } = require('./sobre-nosotros.service')

async function getSobreNosotros(req, res) {
  try {
    const contenido = await obtenerSobreNosotros()
    res.json(contenido)
  } catch (error) {
    console.error('Error en getSobreNosotros:', error)
    res.status(500).json({ error: 'Error al obtener la información de Sobre Nosotros' })
  }
}

async function putSobreNosotros(req, res) {
  try {
    const texto = req.body?.texto ?? ''
    const imagenUrl = req.file ? `/uploads/sobre-nosotros/${req.file.filename}` : undefined

    const anterior = await obtenerSobreNosotros()
    const actualizado = await actualizarSobreNosotros({ texto, imagenUrl })
    if (req.file && anterior?.imagenUrl && anterior.imagenUrl !== imagenUrl) {
      await eliminarImagenLocal(anterior.imagenUrl)
    }
    setAuditContext(req, {
      action: 'ACTUALIZAR_SOBRE_NOSOTROS',
      entity: 'SobreNosotros',
      detail: 'Contenido de sobre nosotros actualizado',
      metadata: { textoLength: texto.length }
    })
    res.json({ mensaje: 'Contenido actualizado correctamente', contenido: actualizado })
  } catch (error) {
    await limpiarSubidas(req)
    console.error('Error en putSobreNosotros:', error)
    res.status(500).json({ error: 'Error al actualizar la información de Sobre Nosotros' })
  }
}

module.exports = { getSobreNosotros, putSobreNosotros }
