const express = require('express')
const { body, validationResult } = require('express-validator')
const { uploadFotos } = require('../../config/multer')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const {
  crearProducto,
  listarProductos,
  listarProductosAdmin,
  obtenerProducto,
  publicarProducto,
  editarProducto,
  eliminarProducto,
  actualizarStockProducto, subirFotosProducto, quitarFotoProducto
} = require('./productos.controller')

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

// POST /api/productos - Crear producto (requiere auth + admin)
router.post(
  '/',
  verifyToken,
  requireRole('ADMIN'),
  uploadFotos,
  body('nombre')
    .notEmpty()
    .withMessage('El nombre es requerido'),
  body('precio')
    .isFloat({ min: 0.01 })
    .withMessage('El precio debe ser un número mayor a 0'),
  body('categoriaId')
    .isInt()
    .withMessage('La categoría debe ser un número entero'),
  validarErrores,
  crearProducto
)

// IMPORTANTE: Esta ruta DEBE ir ANTES de GET /:id
// para que Express no la interprete como un producto con id='admin'
router.post('/:id/fotos', verifyToken, requireRole('ADMIN'), uploadFotos, subirFotosProducto)
router.delete('/:id/fotos/:fotoId', verifyToken, requireRole('ADMIN'), quitarFotoProducto)

router.get('/admin', verifyToken, requireRole('ADMIN'), listarProductosAdmin)

// GET /api/productos - Listar productos públicos (público)
router.get('/', listarProductos)

// GET /api/productos/:id - Obtener producto específico (público)
router.get('/:id', obtenerProducto)

// PATCH /api/productos/:id/publicar - Publicar producto (requiere auth + admin)
router.patch(
  '/:id/publicar',
  verifyToken,
  requireRole('ADMIN'),
  publicarProducto
)

// PUT /api/productos/:id - Editar producto (requiere auth + admin)
router.put('/:id', verifyToken, requireRole('ADMIN'), editarProducto)

// DELETE /api/productos/:id - Eliminar producto soft delete (requiere auth + admin)
router.delete('/:id', verifyToken, requireRole('ADMIN'), eliminarProducto)

// PATCH /api/productos/:id/stock - Actualizar stock (requiere auth + admin)
router.patch('/:id/stock', verifyToken, requireRole('ADMIN'), actualizarStockProducto)

module.exports = router
