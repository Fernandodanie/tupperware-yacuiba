const express = require('express')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const { crearPedido, listarPedidos, obtenerPedido } = require('./pedidos.controller')
const router = express.Router()

router.post('/', crearPedido)
router.get('/', verifyToken, requireRole('ADMIN'), listarPedidos)
router.get('/:id', verifyToken, requireRole('ADMIN'), obtenerPedido)

module.exports = router
