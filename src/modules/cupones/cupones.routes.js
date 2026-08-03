const express = require('express')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const { listarCupones, crearCupon, validarCupon, editarCupon, eliminarCupon } = require('./cupones.controller')
const router = express.Router()

router.get('/', verifyToken, requireRole('ADMIN'), listarCupones)
router.post('/', verifyToken, requireRole('ADMIN'), crearCupon)
router.put('/:id', verifyToken, requireRole('ADMIN'), editarCupon)
router.delete('/:id', verifyToken, requireRole('ADMIN'), eliminarCupon)
router.post('/validar', verifyToken, validarCupon)

module.exports = router
