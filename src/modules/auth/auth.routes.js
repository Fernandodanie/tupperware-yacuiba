const express = require('express')
const { body, validationResult } = require('express-validator')
console.log('Cargando rutas de auth')
const router = express.Router()
const controller = require('./auth.controller')

function handleValidation(req, res, next) {
	const errors = validationResult(req)
	if (!errors.isEmpty()) {
		return res.status(400).json({ errors: errors.array() })
	}
	next()
}

router.post(
	'/register',
	[
		body('nombre').notEmpty().withMessage('nombre requerido'),
		body('telefono').notEmpty().withMessage('telefono requerido'),
		body('password').notEmpty().withMessage('password requerido')
	],
	handleValidation,
	controller.register
)

router.post(
	'/login',
	[
		body('telefono').notEmpty().withMessage('telefono requerido'),
		body('password').notEmpty().withMessage('password requerido')
	],
	handleValidation,
	controller.login
)

module.exports = router

// Debug: print router stack
try {
	if (router && router.stack) {
		console.log('Auth router stack:', router.stack.map((s) => ({ name: s.name, keys: Object.keys(s) })))
	}
} catch (e) {
	console.error('Error mostrando auth router stack', e)
}
