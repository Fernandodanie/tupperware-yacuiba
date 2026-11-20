const { setAuditContext } = require('../../middlewares/audit')
const { listar, crear, editar, eliminar } = require('./categorias.service')

/**
 * GET /api/categorias
 * Lista todas las categorías (público)
 */
async function obtenerCategorias(req, res) {
  try {
    const categorias = await listar(req.query.activas === '1')
    res.json({ categorias })
  } catch (error) {
    console.error('Error en controlador obtenerCategorias:', error)
    res.status(500).json({ error: 'Error al obtener categorías' })
  }
}

/**
 * POST /api/categorias
 * Crea una nueva categoría (requiere auth + ADMIN)
 */
async function crearCategoria(req, res) {
  try {
    const { nombre } = req.body

    const categoria = await crear(nombre)

    setAuditContext(req, {
      action: 'CREAR_CATEGORIA',
      entity: 'Categoria',
      detail: 'Categoría creada por el administrador',
      metadata: { nombre }
    })

    res.status(201).json({
      mensaje: 'Categoría creada exitosamente',
      categoria
    })
  } catch (error) {
    console.error('Error en controlador crearCategoria:', error)

    // Diferencia entre error conocido (mensaje controlado) y error inesperado
    if (error.message && error.message.includes('Ya existe')) {
      return res.status(400).json({ error: error.message })
    }

    res.status(500).json({ error: 'Error al crear categoría' })
  }
}

/**
 * PUT /api/categorias/:id
 * Edita una categoría (requiere auth + ADMIN)
 */
async function editarCategoria(req, res) {
  try {
    const { id } = req.params
    const { nombre } = req.body

    const categoria = await editar(id, nombre)

    setAuditContext(req, {
      action: 'EDITAR_CATEGORIA',
      entity: 'Categoria',
      detail: 'Categoría editada por el administrador',
      metadata: { categoriaId: id, nombre }
    })

    res.json({
      mensaje: 'Categoría actualizada exitosamente',
      categoria
    })
  } catch (error) {
    console.error('Error en controlador editarCategoria:', error)

    // Errores conocidos
    if (
      error.message &&
      (error.message.includes('no encontrada') ||
        error.message.includes('Ya existe'))
    ) {
      return res.status(400).json({ error: error.message })
    }

    res.status(500).json({ error: 'Error al actualizar categoría' })
  }
}

/**
 * DELETE /api/categorias/:id
 * Elimina una categoría (requiere auth + ADMIN)
 */
async function eliminarCategoria(req, res) {
  try {
    const { id } = req.params

    const categoria = await eliminar(id)

    setAuditContext(req, {
      action: 'ELIMINAR_CATEGORIA',
      entity: 'Categoria',
      detail: 'Categoría eliminada por el administrador',
      metadata: { categoriaId: id }
    })

    res.json({
      mensaje: 'Categoría eliminada exitosamente',
      categoria
    })
  } catch (error) {
    console.error('Error en controlador eliminarCategoria:', error)

    // Errores conocidos
    if (
      error.message &&
      (error.message.includes('no encontrada') ||
        error.message.includes('No se puede eliminar'))
    ) {
      return res.status(400).json({ error: error.message })
    }

    res.status(500).json({ error: 'Error al eliminar categoría' })
  }
}

module.exports = {
  obtenerCategorias,
  crearCategoria,
  editarCategoria,
  eliminarCategoria
}
