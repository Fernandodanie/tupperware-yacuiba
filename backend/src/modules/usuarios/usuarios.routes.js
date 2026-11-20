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

router.get('/me', verifyToken, controller.getMe)

router.put(
	'/me',
	verifyToken,
	[nombreRule, telefonoRule],
	handleValidation,
	controller.updateMe
)

const passwordRules = [
	body('passwordActual').notEmpty().withMessage('Contraseña actual requerida'),
	body('passwordNuevo')
		.isLength({ min: 8 }).withMessage('La nueva contraseña debe tener al menos 8 caracteres')
		.matches(/\d/).withMessage('La nueva contraseña debe contener al menos un número')
		.matches(/[A-Za-z]/).withMessage('La nueva contraseña debe contener letras'),
	body('confirmacionPasswordNuevo')
		.custom((value, { req }) => {
			if (value !== req.body.passwordNuevo) {
				throw new Error('La confirmación de la nueva contraseña no coincide')
			}
			return true
		})
]

router.post(
	'/cambiar-password',
	verifyToken,
	requireRole('CLIENTE'),
	passwordRules,
	handleValidation,
	controller.cambiarPassword
)

// Alias RESTful
router.put(
	'/me/password',
	verifyToken,
	requireRole('CLIENTE'),
	passwordRules,
	handleValidation,
	controller.cambiarPassword
)

router.get(
	'/me/codigo-recuperacion',
	verifyToken,
	requireRole('CLIENTE'),
	controller.getCodigoRecuperacion
)

router.post(
	'/me/generar-codigo-recuperacion',
	verifyToken,
	requireRole('CLIENTE'),
	[
		body('passwordActual').notEmpty().withMessage('Ingresa tu contraseña actual')
	],
	handleValidation,
	controller.generarCodigoRecuperacion
)

// Rutas administrativas para recuperación asistida
router.get(
	'/admin/buscar-cliente',
	verifyToken,
	requireRole('ADMIN'),
	controller.buscarClienteAdmin
)

router.post(
	'/admin/recuperacion-asistida',
	verifyToken,
	requireRole('ADMIN'),
	[
		body('usuarioId').isInt({ min: 1 }).withMessage('ID de cliente inválido')
	],
	handleValidation,
	controller.generarRecuperacionAsistida
)

module.exports = router
