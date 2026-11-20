const { limpiarSubidas } = require('../../services/imagen-archivo')
const prisma = require('../../config/database')
const { setAuditContext } = require('../../middlewares/audit')
const {
  crear,
  agregarFotos,
  listar,
  listarAdmin,
  obtener,
  publicar,
  editar,
  eliminar,
  actualizarStock, quitarFoto
} = require('./productos.service')

/**
 * POST /api/productos
 * Crea un nuevo producto con fotos (requiere auth + ADMIN)
 */
async function crearProducto(req, res) {
  let nuevoId = null
  try {
    // Fotografías opcionales, con almacenamiento persistente separado.
    // Crear el producto
    const producto = await crear(req.body, req.usuario.id)
    nuevoId = producto.id

    // Agregar fotos
    const fotos = await agregarFotos(producto.id, req.files || [])

    // Retornar producto con fotos
    const productoConFotos = {
      ...producto,
      fotos
    }

    setAuditContext(req, {
      action: 'CREAR_PRODUCTO',
      entity: 'Producto',
      detail: 'Producto creado desde el panel admin',
      metadata: { nombre: req.body?.nombre, categoriaId: req.body?.categoriaId, precio: req.body?.precio }
    })

    res.status(201).json({
      mensaje: 'Producto creado exitosamente',
      producto: productoConFotos
    })
  } catch (error) {
    if (nuevoId) {
      try {
        await prisma.$transaction([
          prisma.fotoProducto.deleteMany({ where: { productoId: nuevoId } }),
          prisma.producto.delete({ where: { id: nuevoId } })
        ])
      } catch (_) { console.error('No se pudo revertir el producto incompleto') }
    }
    await limpiarSubidas(req)
    console.error('Error en controlador crearProducto:', error)

    if (error.message) {
      return res.status(400).json({ error: error.message })
    }

    res.status(500).json({ error: 'Error al crear producto' })
  }
}

/**
 * GET /api/productos
 * Lista productos públicos activos (público)
 * Acepta query param ?categoriaId=X
 */
async function listarProductos(req, res) {
  try {
    const { categoriaId } = req.query
    const productos = await listar(categoriaId)
    res.json({ productos })
  } catch (error) {
    console.error('Error en controlador listarProductos:', error)
    res.status(500).json({ error: 'Error al listar productos' })
  }
}

/**
 * GET /api/productos/admin
 * Lista TODOS los productos (requiere auth + ADMIN)
 */
async function listarProductosAdmin(req, res) {
  try {
    const productos = await listarAdmin()
    res.json({ productos })
  } catch (error) {
    console.error('Error en controlador listarProductosAdmin:', error)
    res.status(500).json({ error: 'Error al listar productos' })
  }
}

/**
 * GET /api/productos/:id
 * Obtiene un producto específico (público)
 */
async function obtenerProducto(req, res) {
  try {
    const { id } = req.params
    const producto = await obtener(id)
    res.json({ producto })
  } catch (error) {
    console.error('Error en controlador obtenerProducto:', error)

    if (error.message && error.message.includes('no encontrado')) {
      return res.status(404).json({ error: error.message })
    }

    res.status(500).json({ error: 'Error al obtener producto' })
  }
}

/**
 * PATCH /api/productos/:id/publicar
 * Publica un producto (requiere auth + ADMIN)
 */
async function publicarProducto(req, res) {
  try {
    const { id } = req.params
    const producto = await publicar(id, req.usuario.id)

    res.json({
      mensaje: 'Producto publicado exitosamente',
      producto
    })
  } catch (error) {
    console.error('Error en controlador publicarProducto:', error)

    if (error.message) {
      return res.status(400).json({ error: error.message })
    }

    res.status(500).json({ error: 'Error al publicar producto' })
  }
}

/**
 * PUT /api/productos/:id
 * Edita un producto existente (requiere auth + ADMIN)
 */
async function editarProducto(req, res) {
  try {
    const { id } = req.params
    const producto = await editar(id, req.body, req.usuario.id)

    setAuditContext(req, {
      action: 'EDITAR_PRODUCTO',
      entity: 'Producto',
      detail: 'Producto editado por el administrador',
      metadata: { entidadId: Number(id), nombre: req.body?.nombre }
    })

    res.json({ mensaje: 'Producto actualizado', producto })
  } catch (error) {
    console.error('Error en editarProducto:', error)
    if (error.message) return res.status(400).json({ error: error.message })
    res.status(500).json({ error: 'Error al editar producto' })
  }
}

/**
 * DELETE /api/productos/:id
 * Elimina un producto (soft delete - requiere auth + ADMIN)
 */
async function eliminarProducto(req, res) {
  try {
    const { id } = req.params
    await eliminar(id)

    setAuditContext(req, {
      action: 'ELIMINAR_PRODUCTO',
      entity: 'Producto',
      detail: 'Producto eliminado por el administrador',
      metadata: { entidadId: Number(id) }
    })

    res.json({ mensaje: 'Producto eliminado correctamente' })
  } catch (error) {
    console.error('Error en eliminarProducto:', error)
    if (error.message) return res.status(400).json({ error: error.message })
    res.status(500).json({ error: 'Error al eliminar producto' })
  }
}

/**
 * PATCH /api/productos/:id/stock
 * Actualiza el stock de un producto (requiere auth + ADMIN)
 */
async function actualizarStockProducto(req, res) {
  try {
    const { id } = req.params
    const { stock } = req.body
    const producto = await actualizarStock(id, stock)
    res.json({ mensaje: 'Stock actualizado', producto })
  } catch (error) {
    console.error('Error en actualizarStockProducto:', error)
    if (error.message) return res.status(400).json({ error: error.message })
    res.status(500).json({ error: 'Error al actualizar stock' })
  }
}


/** Cargar fotos en una ficha existente sin reemplazar ni borrar las anteriores. */
async function subirFotosProducto(req, res) {
  try {
    const id = Number(req.params.id)
    if (!Number.isInteger(id) || id <= 0) throw new Error('Producto inválido')
    const existe = await prisma.producto.findUnique({ where: { id } })
    if (!existe || existe.estado === 'ELIMINADO') return res.status(404).json({ error: 'Producto no encontrado' })
    if (!(req.files || []).length) return res.status(400).json({ error: 'Selecciona una fotografía' })
    const fotos = await agregarFotos(id, req.files)
    res.status(201).json({ mensaje: 'Fotografías guardadas permanentemente', fotos })
  } catch (error) {
    await limpiarSubidas(req)
    res.status(400).json({ error: error.message || 'No se pudieron guardar las fotos' })
  }
}
async function quitarFotoProducto(req, res) {
  try {
    await quitarFoto(req.params.id, req.params.fotoId)
    res.json({ mensaje: 'Fotografía retirada del producto' })
  } catch (error) { res.status(404).json({ error: error.message || 'Foto no encontrada' }) }
}

module.exports = {
  crearProducto,
  listarProductos,
  listarProductosAdmin,
  obtenerProducto,
  publicarProducto,
  editarProducto,
  eliminarProducto,
  actualizarStockProducto, subirFotosProducto, quitarFotoProducto
}
