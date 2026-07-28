const express = require('express')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const { listarCupones, crearCupon, validarCupon } = require('./cupones.controller')
const router = express.Router()

router.get('/', verifyToken, requireRole('ADMIN'), listarCupones)
router.post('/', verifyToken, requireRole('ADMIN'), crearCupon)
router.post('/validar', verifyToken, validarCupon)

module.exports = router
