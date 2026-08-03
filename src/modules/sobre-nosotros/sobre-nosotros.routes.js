const express = require('express')
const router = express.Router()
const { uploadSobreNosotros } = require('../../config/multer')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const { getSobreNosotros, putSobreNosotros } = require('./sobre-nosotros.controller')

router.get('/', getSobreNosotros)
router.put('/', uploadSobreNosotros, verifyToken, requireRole('ADMIN'), putSobreNosotros)

module.exports = router
