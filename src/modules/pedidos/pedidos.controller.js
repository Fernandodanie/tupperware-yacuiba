const { crear, listar, obtener } = require('./pedidos.service')

async function crearPedido(req, res) {
  try {
    const pedido = await crear(req.body)
    res.status(201).json({ mensaje: 'Pedido creado', pedido })
  } catch (error) {
    console.error('Error crearPedido:', error)
    res.status(400).json({ error: error.message })
  }
}

async function listarPedidos(req, res) {
  try {
    const pedidos = await listar()
    res.json({ pedidos })
  } catch (error) {
    console.error('Error listarPedidos:', error)
    res.status(500).json({ error: 'Error al listar pedidos' })
  }
}

async function obtenerPedido(req, res) {
  try {
    const pedido = await obtener(req.params.id)
    res.json({ pedido })
  } catch (error) {
    console.error('Error obtenerPedido:', error)
    res.status(404).json({ error: error.message })
  }
}

module.exports = { crearPedido, listarPedidos, obtenerPedido }
