const { setAuditContext } = require('../../middlewares/audit')
const { listar, crear, validar, consumir, editar, eliminar } = require('./cupones.service')

async function editarCupon(req, res) {
  try {
    const { id } = req.params
    const cupon = await editar(id, req.body)

    setAuditContext(req, {
      action: 'EDITAR_CUPON',
      entity: 'Cupon',
      detail: 'Cupón editado por el administrador',
      metadata: { entidadId: Number(id) }
    })

    res.json({ mensaje: 'Cupón actualizado', cupon })
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
}

async function eliminarCupon(req, res) {
  try {
    const { id } = req.params
    const cupon = await eliminar(id)

    setAuditContext(req, {
      action: 'ELIMINAR_CUPON',
      entity: 'Cupon',
      detail: 'Cupón eliminado por el administrador',
      metadata: { entidadId: Number(id) }
    })

    res.json({ mensaje: 'Cupón eliminado', cupon })
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
}

async function listarCupones(req, res) {
  try {
    const cupones = await listar()
    res.json({ cupones })
  } catch (error) {
    res.status(500).json({ error: error.message })
  }
}

async function crearCupon(req, res) {
  try {
    const cupon = await crear(req.body)
    setAuditContext(req, {
      action: 'CREAR_CUPON',
      entity: 'Cupon',
      detail: 'Cupón creado por el administrador',
      metadata: { codigo: req.body?.codigo }
    })
    res.status(201).json({ mensaje: 'Cupón creado', cupon })
  } catch (error) {
    const status = error.code === 'DUPLICATE' ? 400 : 400
    res.status(status).json({ error: error.message })
  }
}

async function validarCupon(req, res) {
  try {
    const cupon = await validar(req.body.codigo)
    res.json({ cupon })
  } catch (error) {
    res.status(400).json({ error: error.message })
  }
}

module.exports = { listarCupones, crearCupon, validarCupon, consumir, editarCupon, eliminarCupon }
