const express = require('express')
const router = express.Router()
const { uploadSobreNosotros } = require('../../config/multer')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const { getSobreNosotros, putSobreNosotros } = require('./sobre-nosotros.controller')

router.get('/', getSobreNosotros)
router.put('/', verifyToken, requireRole('ADMIN'), uploadSobreNosotros, putSobreNosotros)

module.exports = router
