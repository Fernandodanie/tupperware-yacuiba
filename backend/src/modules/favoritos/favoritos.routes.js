const express = require('express')
const { body, param, validationResult } = require('express-validator')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const controller = require('./favoritos.controller')
const router = express.Router()

function handleValidation(req, res, next) {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    const first = errors.array()[0]
    return res.status(400).json({ error: first.msg })
  }
  next()
}

router.get('/', verifyToken, requireRole('CLIENTE'), controller.listar)

router.post(
  '/',
  verifyToken,
  requireRole('CLIENTE'),
  body('productoId')
    .isInt({ min: 1 })
    .withMessage('Id de producto inválido'),
  handleValidation,
  controller.crear
)

router.delete(
  '/:productoId',
  verifyToken,
  requireRole('CLIENTE'),
  param('productoId')
    .isInt({ min: 1 })
    .withMessage('Id de producto inválido'),
  handleValidation,
  controller.eliminar
)

module.exports = router
