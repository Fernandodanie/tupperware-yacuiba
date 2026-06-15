const express = require('express')
const { body, validationResult } = require('express-validator')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const {
  obtenerCategorias,
  crearCategoria,
  editarCategoria,
  eliminarCategoria
} = require('./categorias.controller')

const router = express.Router()

// Middleware para manejo de errores de validación
const validarErrores = (req, res, next) => {
  const errors = validationResult(req)
  if (!errors.isEmpty()) {
    return res.status(400).json({
      error: 'Validación fallida',
      detalles: errors.array()
    })
  }
  next()
}

// GET /api/categorias - Obtener todas las categorías (público)
router.get('/', obtenerCategorias)

// POST /api/categorias - Crear categoría (requiere auth + admin)
router.post(
  '/',
  body('nombre')
    .notEmpty()
    .withMessage('El nombre es requerido')
    .trim()
    .isLength({ min: 1 })
    .withMessage('El nombre no puede estar vacío'),
  validarErrores,
  verifyToken,
  requireRole('ADMIN'),
  crearCategoria
)

// PUT /api/categorias/:id - Editar categoría (requiere auth + admin)
router.put(
  '/:id',
  body('nombre')
    .notEmpty()
    .withMessage('El nombre es requerido')
    .trim()
    .isLength({ min: 1 })
    .withMessage('El nombre no puede estar vacío'),
  validarErrores,
  verifyToken,
  requireRole('ADMIN'),
  editarCategoria
)

// DELETE /api/categorias/:id - Eliminar categoría (requiere auth + admin)
router.delete(
  '/:id',
  verifyToken,
  requireRole('ADMIN'),
  eliminarCategoria
)

module.exports = router
