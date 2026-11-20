const prisma = require('../../config/database')

/**
 * Lista todas las categorías ordenadas por nombre
 * incluye conteo de productos
 * @returns {Promise<Array>} Array de categorías
 */
async function listar(soloActivas = false) {
  try {
    const categorias = await prisma.categoria.findMany({
      ...(soloActivas ? {where:{productos:{some:{estado:'ACTIVO'}}}} : {}),
      orderBy: { nombre: 'asc' },
      include: {
        _count: {
          select: { productos: true }
        }
      }
    })
    return categorias
  } catch (error) {
    console.error('Error al listar categorías:', error)
    throw error
  }
}

/**
 * Crea una nueva categoría
 * @param {string} nombre Nombre de la categoría
 * @returns {Promise<Object>} La categoría creada
 * @throws {Error} Si ya existe una categoría con ese nombre
 */
async function crear(nombre) {
  try {
    // Verificar si existe una categoría con el mismo nombre (case-insensitive)
    // En SQLite, mode: 'insensitive' puede no funcionar correctamente,
    // así que buscamos todas y comparamos manualmente
    const todasLasCategorias = await prisma.categoria.findMany()
    const existente = todasLasCategorias.find(
      (cat) => cat.nombre.toLowerCase() === nombre.toLowerCase()
    )

    if (existente) {
      throw new Error('Ya existe una categoría con ese nombre')
    }

    // Crear la categoría
    const categoria = await prisma.categoria.create({
      data: { nombre },
      include: {
        _count: {
          select: { productos: true }
        }
      }
    })

    return categoria
  } catch (error) {
    console.error('Error al crear categoría:', error)
    throw error
  }
}

/**
 * Edita una categoría existente
 * @param {number|string} id ID de la categoría
 * @param {string} nombre Nuevo nombre
 * @returns {Promise<Object>} La categoría actualizada
 * @throws {Error} Si el nombre ya existe o la categoría no existe
 */
async function editar(id, nombre) {
  try {
    const idNum = Number(id)

    // Verificar si existe otra categoría con el mismo nombre (excluyendo este registro)
    // En SQLite, mode: 'insensitive' puede no funcionar correctamente,
    // así que buscamos todas y comparamos manualmente
    const todasLasCategorias = await prisma.categoria.findMany()
    const existente = todasLasCategorias.find(
      (cat) =>
        cat.id !== idNum && cat.nombre.toLowerCase() === nombre.toLowerCase()
    )

    if (existente) {
      throw new Error('Ya existe otra categoría con ese nombre')
    }

    // Actualizar la categoría
    const categoria = await prisma.categoria.update({
      where: { id: idNum },
      data: { nombre },
      include: {
        _count: {
          select: { productos: true }
        }
      }
    })

    return categoria
  } catch (error) {
    if (error.code === 'P2025') {
      throw new Error('Categoría no encontrada')
    }
    console.error('Error al editar categoría:', error)
    throw error
  }
}

/**
 * Elimina una categoría si no tiene productos activos
 * @param {number|string} id ID de la categoría
 * @returns {Promise<Object>} La categoría eliminada
 * @throws {Error} Si hay productos activos o no existe la categoría
 */
async function eliminar(id) {
  try {
    const idNum = Number(id)

    // Contar productos activos en esta categoría
    const productosActivos = await prisma.producto.count({
      where: {
        categoriaId: idNum,
        estado: 'ACTIVO'
      }
    })

    if (productosActivos > 0) {
      throw new Error(
        `No se puede eliminar: hay ${productosActivos} productos activos en esta categoría`
      )
    }

    // Eliminar la categoría
    const categoria = await prisma.categoria.delete({
      where: { id: idNum }
    })

    return categoria
  } catch (error) {
    if (error.code === 'P2025') {
      throw new Error('Categoría no encontrada')
    }
    console.error('Error al eliminar categoría:', error)
    throw error
  }
}

module.exports = {
  listar,
  crear,
  editar,
  eliminar
}
