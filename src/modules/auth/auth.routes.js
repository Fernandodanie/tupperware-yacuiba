const express = require('express')
const { body, validationResult } = require('express-validator')
console.log('Cargando rutas de auth')
const router = express.Router()
const controller = require('./auth.controller')

function handleValidation(req, res, next) {
	const errors = validationResult(req)
	if (!errors.isEmpty()) {
		const first = errors.array()[0]
		return res.status(400).json({ error: first.msg })
	}
	next()
}

const passwordRules = [
	body('password')
		.isLength({ min: 8 }).withMessage('La contraseña debe tener al menos 8 caracteres')
		.matches(/\d/).withMessage('La contraseña debe contener al menos un número')
		.matches(/[A-Za-z]/).withMessage('La contraseña debe contener letras')
]

const telefonoRule = body('telefono')
	.notEmpty().withMessage('Teléfono requerido')
	.matches(/^\d{6,15}$/).withMessage('Teléfono inválido, solo dígitos (6-15 caracteres)')

router.post(
	'/registro',
	[
		body('nombre').notEmpty().withMessage('Nombre requerido'),
		telefonoRule,
		...passwordRules
	],
	handleValidation,
	controller.register
)

// keep legacy english path for compatibility
router.post(
	'/register',
	[
		body('nombre').notEmpty().withMessage('Nombre requerido'),
		telefonoRule,
		...passwordRules
	],
	handleValidation,
	controller.register
)

router.post(
	'/login',
	[
		body('telefono').notEmpty().withMessage('Teléfono requerido'),
		body('password').notEmpty().withMessage('Password requerido')
	],
	handleValidation,
	controller.login
)

// simple logout endpoint (stateless JWT apps often handle logout client-side)
router.post('/logout', (req, res) => {
	return res.json({ mensaje: 'Sesión cerrada' })
})

module.exports = router

// Debug: print router stack
try {
	if (router && router.stack) {
		console.log('Auth router stack:', router.stack.map((s) => ({ name: s.name, keys: Object.keys(s) })))
	}
} catch (e) {
	console.error('Error mostrando auth router stack', e)
}
