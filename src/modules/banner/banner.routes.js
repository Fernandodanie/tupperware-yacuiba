const express = require('express')
const router = express.Router()
const { uploadBanner } = require('../../config/multer')
const { verifyToken, requireRole } = require('../../middlewares/auth')
const {
  obtenerBanner,
  listarTodos,
  crearBanner,
  eliminarBanner,
  reordenar
} = require('./banner.controller')

// GET /api/banner         — Banners activos (público, carrusel)
router.get('/', obtenerBanner)

// GET /api/banner/todos   — Todos los banners (admin)
router.get('/todos', verifyToken, requireRole('ADMIN'), listarTodos)

// POST /api/banner        — Subir nuevo banner (admin)
router.post('/', uploadBanner, verifyToken, requireRole('ADMIN'), crearBanner)

// PATCH /api/banner/reordenar — Reordenar (admin)
router.patch('/reordenar', verifyToken, requireRole('ADMIN'), reordenar)

// DELETE /api/banner/:id  — Desactivar banner (admin)
router.delete('/:id', verifyToken, requireRole('ADMIN'), eliminarBanner)

module.exports = router