const { listar, crear, validar, consumir } = require('./cupones.service')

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

module.exports = { listarCupones, crearCupon, validarCupon, consumir }
