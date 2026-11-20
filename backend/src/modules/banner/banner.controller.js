const { limpiarSubidas, eliminarImagenLocal } = require('../../services/imagen-archivo')
const { setAuditContext } = require('../../middlewares/audit')
const {
  obtenerBannersActivos,
  obtenerTodosLosBanners,
  subirBanner,
  desactivarBanner,
  actualizarBanner,
  reordenarBanners
} = require('./banner.service')

/**
 * GET /api/banner
 * Devuelve todos los banners activos ordenados (público)
 */
async function obtenerBanner(req, res) {
  try {
    const banners = await obtenerBannersActivos()
    res.json({ banners })
  } catch (error) {
    console.error('Error en obtenerBanner:', error)
    res.status(500).json({ error: 'Error al obtener banners' })
  }
}

/**
 * GET /api/banner/todos
 * Devuelve todos los banners activos e inactivos (solo ADMIN)
 */
async function listarTodos(req, res) {
  try {
    const banners = await obtenerTodosLosBanners()
    res.json({ banners })
  } catch (error) {
    console.error('Error en listarTodos:', error)
    res.status(500).json({ error: 'Error al obtener banners' })
  }
}

/**
 * POST /api/banner
 * Sube un nuevo banner (ADMIN)
 */
async function crearBanner(req, res) {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No se subió ninguna imagen' })
    }

    const imagenUrl = '/uploads/banner/' + req.file.filename
    const nuevoBanner = await subirBanner(imagenUrl, req.usuario.id)

    setAuditContext(req, {
      action: 'CREAR_BANNER',
      entity: 'Banner',
      detail: 'Banner creado por el administrador',
      metadata: { imagenUrl }
    })

    res.status(201).json({
      mensaje: 'Banner subido exitosamente',
      banner: nuevoBanner
    })
  } catch (error) {
    await limpiarSubidas(req)
    console.error('Error en crearBanner:', error)
    res.status(500).json({ error: 'Error al subir banner' })
  }
}

/**
 * DELETE /api/banner/:id
 * Desactiva un banner (ADMIN)
 */
async function editarBanner(req, res) {
  try {
    const { id } = req.params
    const imagenUrl = req.file
      ? '/uploads/banner/' + req.file.filename
      : req.body?.imagenUrl
    const activo = req.body?.activo !== undefined
      ? req.body.activo === true || req.body.activo === 'true'
      : undefined

    const anterior = await require('./banner.service').obtenerBannerPorId(id)
    const bannerActualizado = await actualizarBanner(id, { imagenUrl, activo })
    if (req.file && anterior?.imagenUrl && anterior.imagenUrl !== imagenUrl) {
      await eliminarImagenLocal(anterior.imagenUrl)
    }

    setAuditContext(req, {
      action: 'EDITAR_BANNER',
      entity: 'Banner',
      detail: 'Banner editado por el administrador',
      metadata: { entidadId: Number(id), imagenUrl, activo }
    })

    res.json({
      mensaje: 'Banner actualizado correctamente',
      banner: bannerActualizado
    })
  } catch (error) {
    await limpiarSubidas(req)
    console.error('Error en editarBanner:', error)
    res.status(500).json({ error: 'Error al editar banner' })
  }
}

async function eliminarBanner(req, res) {
  try {
    const { id } = req.params
    const bannerDesactivado = await desactivarBanner(id)
    // El borrado administrativo es lógico; solo la imagen física se retira.
    await eliminarImagenLocal(bannerDesactivado.imagenUrl)

    setAuditContext(req, {
      action: 'ELIMINAR_BANNER',
      entity: 'Banner',
      detail: 'Banner desactivado por el administrador',
      metadata: { entidadId: Number(id) }
    })

    res.json({
      mensaje: 'Banner desactivado exitosamente',
      banner: bannerDesactivado
    })
  } catch (error) {
    console.error('Error en eliminarBanner:', error)
    if (error.code === 'P2025') {
      return res.status(404).json({ error: 'Banner no encontrado' })
    }
    res.status(500).json({ error: 'Error al desactivar banner' })
  }
}

/**
 * PATCH /api/banner/reordenar
 * Reordena los banners dado un array de IDs (ADMIN)
 * Body: { ids: [3, 1, 2] }
 */
async function reordenar(req, res) {
  try {
    const { ids } = req.body

    if (!Array.isArray(ids) || ids.length === 0) {
      return res.status(400).json({ error: 'Se requiere un array de IDs' })
    }

    await reordenarBanners(ids)
    res.json({ mensaje: 'Orden actualizado correctamente' })
  } catch (error) {
    console.error('Error en reordenar:', error)
    res.status(500).json({ error: 'Error al reordenar banners' })
  }
}

module.exports = {
  obtenerBanner,
  listarTodos,
  crearBanner,
  editarBanner,
  eliminarBanner,
  reordenar
}