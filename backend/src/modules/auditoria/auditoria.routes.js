const express = require('express')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const { obtenerLogsAdmin } = require('./auditoria.controller')

const router = express.Router()

router.get('/', verifyToken, requireRole('ADMIN'), obtenerLogsAdmin)

module.exports = router
