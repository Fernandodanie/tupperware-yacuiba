const { setAuditContext } = require('../../middlewares/audit')
const { crear, listar, listarPorUsuario, obtener, cambiarEstado, cancelarPedido } = require('./pedidos.service')

async function crearPedido(req, res) {
  try {
    const idempotencyHeader = req.headers['idempotency-key'] || req.headers['x-idempotency-key']
    const payload = { ...req.body }
    if (idempotencyHeader && !payload.idempotencyKey) {
      payload.idempotencyKey = String(idempotencyHeader).trim()
    }
    const pedido = await crear(payload, req.usuario.id)
    res.status(201).json({ mensaje: 'Pedido creado', pedido })
  } catch (error) {
    console.error('Error crearPedido:', error)
    const status = error.statusCode || 400
    res.status(status).json({ error: error.message })
  }
}

async function listarPedidosUsuario(req, res) {
  try {
    const { estado, desde, hasta } = req.query
    const pedidos = await listarPorUsuario(req.usuario.id, { estado, desde, hasta })
    res.json({ pedidos })
  } catch (error) {
    console.error('Error listarPedidosUsuario:', error)
    res.status(500).json({ error: 'Error al listar pedidos del usuario' })
  }
}

async function listarPedidos(req, res) {
  try {
    const { estado, desde, hasta } = req.query
    const pedidos = await listar({ estado, desde, hasta })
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
    if (error.message.includes('inválido')) {
      return res.status(400).json({ error: error.message })
    }
    res.status(404).json({ error: error.message })
  }
}

async function cambiarEstadoPedido(req, res) {
  try {
    const { estado } = req.body
    if (!estado) {
      return res.status(400).json({ error: 'Estado requerido' })
    }
    const pedido = await cambiarEstado(req.params.id, estado)
    setAuditContext(req, {
      action: 'CAMBIAR_ESTADO_PEDIDO',
      entity: 'Pedido',
      detail: 'Estado del pedido actualizado',
      metadata: { pedidoId: req.params.id, estado }
    })
    res.json({ mensaje: 'Estado actualizado', pedido })
  } catch (error) {
    console.error('Error cambiarEstadoPedido:', error)
    if (error.message.includes('inválido')) {
      return res.status(400).json({ error: error.message })
    }
    if (error.message.includes('no encontrado')) {
      return res.status(404).json({ error: error.message })
    }
    return res.status(400).json({ error: error.message })
  }
}

async function cancelarPedidoController(req, res) {
  try {
    const pedido = await cancelarPedido(req.params.id, req.usuario?.id, { esAdmin: req.usuario?.rol === 'ADMIN' })
    setAuditContext(req, {
      action: 'CANCELAR_PEDIDO',
      entity: 'Pedido',
      detail: 'Pedido cancelado',
      metadata: { pedidoId: req.params.id }
    })
    res.json({ mensaje: 'Pedido cancelado', pedido })
  } catch (error) {
    console.error('Error cancelarPedidoController:', error)
    if (error.message.includes('inválido')) {
      return res.status(400).json({ error: error.message })
    }
    if (error.message.includes('No tienes permiso')) {
      return res.status(403).json({ error: error.message })
    }
    if (error.message.includes('no encontrado')) {
      return res.status(404).json({ error: error.message })
    }
    return res.status(400).json({ error: error.message })
  }
}

module.exports = { crearPedido, listarPedidos, listarPedidosUsuario, obtenerPedido, cambiarEstadoPedido, cancelarPedidoController }
