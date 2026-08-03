const express = require('express')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const { getVentasReport, exportarVentasReport } = require('./reportes.controller')

const router = express.Router()

router.get('/ventas', verifyToken, requireRole('ADMIN'), getVentasReport)
router.get('/ventas/exportar', verifyToken, requireRole('ADMIN'), exportarVentasReport)

module.exports = router
