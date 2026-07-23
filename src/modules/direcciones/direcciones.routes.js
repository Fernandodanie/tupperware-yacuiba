const express = require('express')
const { body, validationResult } = require('express-validator')
const { verifyToken } = require('../../middlewares/auth')
const controller = require('./direcciones.controller')

const router = express.Router()

function handleValidation(req, res, next) {
	const errors = validationResult(req)
	if (!errors.isEmpty()) {
		const first = errors.array()[0]
		return res.status(400).json({ error: first.msg })
	}
	next()
}

const directionRules = [
	body('alias')
		.notEmpty().withMessage('Alias requerido')
		.isLength({ min: 2, max: 20 }).withMessage('Alias debe tener entre 2 y 20 caracteres'),
	body('calle')
		.notEmpty().withMessage('Calle requerida')
		.isLength({ min: 3 }).withMessage('Calle debe tener al menos 3 caracteres'),
	body('referencia')
		.notEmpty().withMessage('Referencia requerida')
		.isLength({ min: 3 }).withMessage('Referencia debe tener al menos 3 caracteres'),
	body('zona')
		.notEmpty().withMessage('Zona/barrio requerido')
		.isLength({ min: 2 }).withMessage('Zona debe tener al menos 2 caracteres')
]

router.get('/', verifyToken, controller.listar)

router.post(
	'/',
	verifyToken,
	directionRules,
	handleValidation,
	controller.crear
)

router.put(
	'/:id',
	verifyToken,
	directionRules,
	handleValidation,
	controller.actualizar
)

router.delete('/:id', verifyToken, controller.eliminar)

module.exports = router
