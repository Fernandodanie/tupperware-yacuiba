const { setAuditContext } = require('../../middlewares/audit')
const { listarFaqsPublicas, listarFaqsAdmin, crearFaq, actualizarFaq, eliminarFaq } = require('./faq.service')

async function getFaqs(req, res) {
  try {
    const faqs = await listarFaqsPublicas()
    res.json(faqs)
  } catch (error) {
    console.error('Error en getFaqs:', error)
    res.status(500).json({ error: 'Error al obtener las preguntas frecuentes' })
  }
}

async function getFaqsAdmin(req, res) {
  try {
    const faqs = await listarFaqsAdmin()
    res.json(faqs)
  } catch (error) {
    console.error('Error en getFaqsAdmin:', error)
    res.status(500).json({ error: 'Error al obtener las preguntas frecuentes' })
  }
}

async function postFaq(req, res) {
  try {
    const payload = {
      pregunta: req.body?.pregunta?.trim() || '',
      respuesta: req.body?.respuesta?.trim() || '',
      orden: Number(req.body?.orden ?? 0),
      visible: req.body?.visible !== undefined ? Boolean(req.body.visible) : true
    }

    if (!payload.pregunta || !payload.respuesta) {
      return res.status(400).json({ error: 'Pregunta y respuesta son obligatorias' })
    }

    const creada = await crearFaq(payload)
    setAuditContext(req, {
      action: 'CREAR_FAQ',
      entity: 'Pregunta',
      detail: 'Pregunta frecuente creada',
      metadata: { pregunta: payload.pregunta }
    })
    res.status(201).json(creada)
  } catch (error) {
    console.error('Error en postFaq:', error)
    res.status(500).json({ error: 'Error al crear la pregunta frecuente' })
  }
}

async function putFaq(req, res) {
  try {
    const id = Number(req.params.id)
    const payload = {
      ...(req.body?.pregunta !== undefined ? { pregunta: req.body.pregunta?.trim() || '' } : {}),
      ...(req.body?.respuesta !== undefined ? { respuesta: req.body.respuesta?.trim() || '' } : {}),
      ...(req.body?.orden !== undefined ? { orden: Number(req.body.orden ?? 0) } : {}),
      ...(req.body?.visible !== undefined ? { visible: Boolean(req.body.visible) } : {})
    }

    if (!payload.pregunta || !payload.respuesta) {
      return res.status(400).json({ error: 'Pregunta y respuesta son obligatorias' })
    }

    const actualizada = await actualizarFaq(id, payload)
    setAuditContext(req, {
      action: 'EDITAR_FAQ',
      entity: 'Pregunta',
      detail: 'Pregunta frecuente actualizada',
      metadata: { faqId: id }
    })
    res.json(actualizada)
  } catch (error) {
    console.error('Error en putFaq:', error)
    if (error.code === 'NOT_FOUND') {
      return res.status(404).json({ error: error.message })
    }
    res.status(500).json({ error: 'Error al actualizar la pregunta frecuente' })
  }
}

async function deleteFaq(req, res) {
  try {
    const id = Number(req.params.id)
    await eliminarFaq(id)
    setAuditContext(req, {
      action: 'ELIMINAR_FAQ',
      entity: 'Pregunta',
      detail: 'Pregunta frecuente eliminada',
      metadata: { faqId: id }
    })
    res.json({ mensaje: 'Pregunta frecuente eliminada correctamente' })
  } catch (error) {
    console.error('Error en deleteFaq:', error)
    if (error.code === 'NOT_FOUND') {
      return res.status(404).json({ error: error.message })
    }
    res.status(500).json({ error: 'Error al eliminar la pregunta frecuente' })
  }
}

module.exports = { getFaqs, getFaqsAdmin, postFaq, putFaq, deleteFaq }
