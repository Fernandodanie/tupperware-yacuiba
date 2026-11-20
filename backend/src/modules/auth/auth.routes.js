const express = require('express')
const { body, validationResult } = require('express-validator')
const router = express.Router()
const { limitarRegistro } = require('../../middlewares/limites-publicos')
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
	.matches(/^(?:\d{6,15}|DEMO_TW_\d{6})$/).withMessage('Teléfono inválido (debe tener entre 6 y 15 dígitos)')

router.post(
	'/registro',
  limitarRegistro,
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
  limitarRegistro,
	[
		body('nombre').notEmpty().withMessage('Nombre requerido'),
		telefonoRule,
		...passwordRules
	],
	handleValidation,
	controller.register
)

const { limitarLogin } = require('../../middlewares/login-rate-limit')
const loginRules = [
  body('telefono').notEmpty().withMessage('Teléfono requerido'),
  body('password').notEmpty().withMessage('Password requerido')
]

router.post('/admin/login', limitarLogin, loginRules, handleValidation, controller.loginAdmin)
router.post('/cliente/login', limitarLogin, loginRules, handleValidation, controller.loginCliente)

// La ruta compartida anterior se retira: nunca emitir tokens sin intención de rol.
// Se responde 410 para que los clientes obsoletos se actualicen de forma explícita.
router.post('/login', (_req, res) => res.status(410).json({ error: 'Ruta obsoleta. Actualiza la aplicación.' }))

// simple logout endpoint (stateless JWT apps often handle logout client-side)
router.post('/logout', (req, res) => {
	return res.json({ mensaje: 'Sesión cerrada' })
})

const { limitarRecuperacion } = require('../../middlewares/recuperacion-rate-limit')

router.post(
  '/recuperar/verificar',
  limitarRecuperacion,
  [
    telefonoRule,
    body('codigoRecuperacion').notEmpty().withMessage('Código de recuperación requerido')
  ],
  handleValidation,
  controller.verificarRecuperacion
)

router.post(
  '/recuperar/restablecer',
  limitarRecuperacion,
  [
    body('tokenReset').notEmpty().withMessage('Token de autorización requerido'),
    body('passwordNuevo')
      .isLength({ min: 8 }).withMessage('La contraseña debe tener al menos 8 caracteres')
      .matches(/\d/).withMessage('La contraseña debe contener al menos un número')
      .matches(/[A-Za-z]/).withMessage('La contraseña debe contener letras'),
    body('confirmacionPassword')
      .custom((value, { req }) => {
        if (value !== req.body.passwordNuevo) {
          throw new Error('Las contraseñas no coinciden')
        }
        return true
      })
  ],
  handleValidation,
  controller.restablecerPassword
)

// Permite verificar que el token administrador sigue siendo válido.
const { verifyToken, requireRole } = require('../../middlewares/auth')
router.get('/sesion', verifyToken, requireRole('ADMIN'), (req, res) => {
  res.json({ id: req.usuario.id, rol: req.usuario.rol, valido: true })
})

module.exports = router
