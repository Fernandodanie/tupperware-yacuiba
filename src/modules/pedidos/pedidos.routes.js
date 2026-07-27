const express = require('express')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const { crearPedido, listarPedidos, listarPedidosUsuario, obtenerPedido, cambiarEstadoPedido, cancelarPedidoController } = require('./pedidos.controller')
const router = express.Router()

router.post('/', verifyToken, requireRole('CLIENTE'), crearPedido)
router.get('/mios', verifyToken, requireRole('CLIENTE'), listarPedidosUsuario)
router.get('/', verifyToken, requireRole('ADMIN'), listarPedidos)
router.get('/:id', verifyToken, requireRole('ADMIN'), obtenerPedido)
router.patch('/:id/estado', verifyToken, requireRole('ADMIN'), cambiarEstadoPedido)
router.patch('/:id/cancelar', verifyToken, cancelarPedidoController)

module.exports = router
