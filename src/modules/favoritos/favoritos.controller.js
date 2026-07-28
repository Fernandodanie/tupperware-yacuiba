const service = require('./favoritos.service')

async function listar(req, res) {
  try {
    const usuarioId = req.usuario.id
    const favoritos = await service.listar(usuarioId)
    return res.json({ favoritos })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: 'Error al obtener favoritos' })
  }
}

async function crear(req, res) {
  try {
    const usuarioId = req.usuario.id
    const productoId = parseInt(req.body.productoId, 10)
    const favorito = await service.crear(usuarioId, productoId)
    return res.status(201).json(favorito)
  } catch (err) {
    if (err.code === 'FAV_DUP') {
      return res.status(400).json({ error: 'Producto ya está en favoritos' })
    }
    if (err.code === 'P2003') {
      return res.status(400).json({ error: 'Producto no encontrado' })
    }
    console.error(err)
    return res.status(500).json({ error: 'Error al agregar favorito' })
  }
}

async function eliminar(req, res) {
  try {
    const usuarioId = req.usuario.id
    const productoId = parseInt(req.params.productoId, 10)
    const deleted = await service.eliminar(usuarioId, productoId)
    if (!deleted) {
      return res.status(404).json({ error: 'Favorito no encontrado' })
    }
    return res.json({ ok: true })
  } catch (err) {
    console.error(err)
    return res.status(500).json({ error: 'Error al eliminar favorito' })
  }
}

module.exports = { listar, crear, eliminar }
