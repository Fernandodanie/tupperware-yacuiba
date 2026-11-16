const express = require('express')
const { body, validationResult } = require('express-validator')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const router = express.Router()
const controller = require('./usuarios.controller')

function handleValidation(req, res, next) {
	const errors = validationResult(req)
	if (!errors.isEmpty()) {
		const first = errors.array()[0]
		return res.status(400).json({ error: first.msg })
	}
	next()
}

const telefonoRule = body('telefono')
	.optional()
	.matches(/^\d{6,15}$/).withMessage('Teléfono inválido, solo dígitos (6-15 caracteres)')

const nombreRule = body('nombre')
	.optional()
	.notEmpty().withMessage('Nombre no puede estar vacío')

router.get('/admin', verifyToken, requireRole('ADMIN'), controller.listAdminUsers)
router.get('/admin/:id/pedidos', verifyToken, requireRole('ADMIN'), controller.getUserOrders)

router.get('/me', verifyToken, controller.getMe)

router.put(
	'/me',
	verifyToken,
	[nombreRule, telefonoRule],
	handleValidation,
	controller.updateMe
)

module.exports = router
