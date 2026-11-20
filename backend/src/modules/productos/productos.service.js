const { eliminarImagenLocal } = require('../../services/imagen-archivo')
const prisma = require('../../config/database')

/**
 * Crea un nuevo producto
 * @param {Object} data { nombre, descripcion, precio, stock, categoriaId, publicar }
 * @param {number} adminId ID del admin que crea
 * @returns {Promise<Object>} El producto creado
 */
async function crear(data, adminId) {
  try {
    const { nombre, descripcion, precio, stock, categoriaId, publicar } = data

    // Convertir publicar a booleano (puede venir como string desde form data)
    const publicarBool = publicar === 'true' || publicar === true

    // Determinar estado basado en publicar
    const estado = publicarBool ? 'ACTIVO' : 'BORRADOR'

    const producto = await prisma.producto.create({
      data: {
        nombre,
        descripcion,
        precio: parseFloat(precio),
        stock: parseInt(stock),
        estado,
        categoriaId: parseInt(categoriaId),
        creadoPor: adminId
      },
      include: {
        categoria: { select: { id: true, nombre: true } },
        fotos: { orderBy: { orden: 'asc' } }
      }
    })

    return producto
  } catch (error) {
    console.error('Error al crear producto:', error)
    throw error
  }
}

/**
 * Agrega fotos a un producto
 * @param {number} productoId ID del producto
 * @param {Array} archivos Array de archivos de multer
 * @returns {Promise<Array>} Array de FotoProducto creadas
 * @throws {Error} Si excede el límite de 6 fotos
 */
async function agregarFotos(productoId, archivos) {
  try {
    if (!archivos || archivos.length === 0) {
      return []
    }

    // Contar fotos existentes
    const fotosExistentes = await prisma.fotoProducto.count({
      where: { productoId }
    })

    if (fotosExistentes + archivos.length > 6) {
      throw new Error(
        'El producto no puede tener más de 6 fotos'
      )
    }

    // Alta atómica de las relaciones: evita fotos parcialmente insertadas.
    await prisma.fotoProducto.createMany({
      data: archivos.map((archivo, i) => ({
        productoId,
        url: '/uploads/productos/' + archivo.filename,
        orden: fotosExistentes + i
      }))
    })
    return prisma.fotoProducto.findMany({ where: { productoId }, orderBy: { orden: 'asc' }, skip: fotosExistentes })
  } catch (error) {
    console.error('Error al agregar fotos:', error)
    throw error
  }
}

/**
 * Lista productos públicos activos
 * @param {number|undefined} categoriaId Filtro opcional por categoría
 * @returns {Promise<Array>} Array de productos
 */
async function listar(categoriaId) {
  try {
    const where = { estado: 'ACTIVO' }
    if (categoriaId) {
      where.categoriaId = parseInt(categoriaId)
    }

    const productos = await prisma.producto.findMany({
      where,
      include: {
        categoria: { select: { id: true, nombre: true } },
        fotos: {
          orderBy: { orden: 'asc' },
          take: 1 // Solo la foto principal
        }
      },
      orderBy: [{ categoria: { nombre: 'asc' } }, { nombre: 'asc' }]
    })

    return productos
  } catch (error) {
    console.error('Error al listar productos:', error)
    throw error
  }
}

/**
 * Lista TODOS los productos para admin (excluye eliminados)
 * @returns {Promise<Array>} Array de todos los productos
 */
async function listarAdmin() {
  try {
    const productos = await prisma.producto.findMany({
      where: {
        estado: { not: 'ELIMINADO' }
      },
      include: {
        categoria: { select: { id: true, nombre: true } },
        fotos: { orderBy: { orden: 'asc' } }
      },
      orderBy: { creadoEn: 'desc' }
    })

    return productos
  } catch (error) {
    console.error('Error al listar productos admin:', error)
    throw error
  }
}

/**
 * Obtiene un producto específico
 * @param {number|string} id ID del producto
 * @returns {Promise<Object>} El producto
 * @throws {Error} Si no existe
 */
async function obtener(id) {
  try {
    const idNum = parseInt(id)

    const producto = await prisma.producto.findUnique({
      where: { id: idNum },
      include: {
        categoria: { select: { id: true, nombre: true } },
        fotos: { orderBy: { orden: 'asc' } }
      }
    })

    if (!producto) {
      throw new Error('Producto no encontrado')
    }

    return producto
  } catch (error) {
    console.error('Error al obtener producto:', error)
    throw error
  }
}

/**
 * Publica un producto (cambia estado a ACTIVO)
 * @param {number|string} id ID del producto
 * @param {number} adminId ID del admin que publica
 * @returns {Promise<Object>} El producto actualizado
 * @throws {Error} Si no existe
 */
async function publicar(id, adminId) {
  try {
    const idNum = parseInt(id)

    // Verificar que el producto existe
    const producto = await prisma.producto.findUnique({
      where: { id: idNum },
      include: { fotos: true }
    })

    if (!producto) {
      throw new Error('Producto no encontrado')
    }

    // Se permite publicar sin fotos: el propietario las incorporará después.
    // Actualizar estado a ACTIVO
    const productoActualizado = await prisma.producto.update({
      where: { id: idNum },
      data: { estado: 'ACTIVO' },
      include: {
        categoria: { select: { id: true, nombre: true } },
        fotos: { orderBy: { orden: 'asc' } }
      }
    })

    return productoActualizado
  } catch (error) {
    console.error('Error al publicar producto:', error)
    throw error
  }
}

/**
 * Edita un producto existente
 * @param {number|string} id ID del producto
 * @param {Object} data Campos a actualizar
 * @param {number} adminId ID del admin que edita
 */
async function editar(id, data, adminId) {
  try {
    const idNum = parseInt(id)
    const producto = await prisma.producto.findUnique({ where: { id: idNum } })
    if (!producto) throw new Error('Producto no encontrado')

    const { nombre, descripcion, precio, stock, categoriaId, publicar } = data
    const updateData = {}
    if (nombre !== undefined) updateData.nombre = nombre
    if (descripcion !== undefined) updateData.descripcion = descripcion
    if (precio !== undefined) updateData.precio = parseFloat(precio)
    if (categoriaId !== undefined) updateData.categoriaId = parseInt(categoriaId)
    if (publicar !== undefined) {
      const publicarBool = publicar === 'true' || publicar === true
      updateData.estado = publicarBool ? 'ACTIVO' : 'BORRADOR'
    }
    if (stock !== undefined) {
      const stockNum = parseInt(stock)
      updateData.stock = stockNum
      if (stockNum === 0 && updateData.estado !== 'BORRADOR') {
        updateData.estado = 'AGOTADO'
      } else if (stockNum > 0 && producto.estado === 'AGOTADO') {
        updateData.estado = 'ACTIVO'
      }
    }

    return await prisma.producto.update({
      where: { id: idNum },
      data: updateData,
      include: {
        categoria: { select: { id: true, nombre: true } },
        fotos: { orderBy: { orden: 'asc' } }
      }
    })
  } catch (error) {
    console.error('Error al editar producto:', error)
    throw error
  }
}

/**
 * Elimina un producto (soft delete: cambia estado a ELIMINADO)
 * @param {number|string} id ID del producto
 */
async function eliminar(id) {
  try {
    const idNum = parseInt(id)
    const producto = await prisma.producto.findUnique({ where: { id: idNum }, include: { fotos: true } })
    if (!producto) throw new Error('Producto no encontrado')
    const [eliminado] = await prisma.$transaction([
      prisma.producto.update({ where: { id: idNum }, data: { estado: 'ELIMINADO' } }),
      prisma.fotoProducto.deleteMany({ where: { productoId: idNum } })
    ])
    // Solo borra archivos tras confirmar el cambio en la base de datos.
    for (const foto of producto.fotos) await eliminarImagenLocal(foto.url)
    return eliminado
  } catch (error) {
    console.error('Error al eliminar producto:', error)
    throw error
  }
}

/**
 * Actualiza solo el stock de un producto
 * @param {number|string} id ID del producto
 * @param {number} cantidad Nuevo stock
 */
async function actualizarStock(id, cantidad) {
  try {
    const idNum = parseInt(id)
    const producto = await prisma.producto.findUnique({ where: { id: idNum } })
    if (!producto) throw new Error('Producto no encontrado')

    const stockNum = parseInt(cantidad)
    if (isNaN(stockNum) || stockNum < 0) throw new Error('Stock inválido')

    let estado = producto.estado
    if (stockNum === 0 && estado === 'ACTIVO') estado = 'AGOTADO'
    if (stockNum > 0 && estado === 'AGOTADO') estado = 'ACTIVO'

    return await prisma.producto.update({
      where: { id: idNum },
      data: { stock: stockNum, estado },
      include: {
        categoria: { select: { id: true, nombre: true } },
        fotos: { orderBy: { orden: 'asc' } }
      }
    })
  } catch (error) {
    console.error('Error al actualizar stock:', error)
    throw error
  }
}

/** Subida individual: las fotos viven en el volumen uploads y su URL en PostgreSQL. */
async function quitarFoto(productoId, fotoId) {
  const where = { id: Number(fotoId), productoId: Number(productoId) }
  const foto = await prisma.fotoProducto.findFirst({ where })
  if (!foto) throw new Error('Fotografía no encontrada en este producto')
  await prisma.fotoProducto.delete({ where: { id: foto.id } })
  await eliminarImagenLocal(foto.url)
  return foto
}

module.exports = {
  crear,
  agregarFotos,
  listar,
  listarAdmin,
  obtener,
  publicar,
  editar,
  eliminar,
  actualizarStock,
  quitarFoto
}
