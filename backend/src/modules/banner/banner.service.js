const prisma = require('../../config/database')

/**
 * Obtiene todos los banners activos ordenados
 * @returns {Promise<Array>} Lista de banners activos
 */
async function obtenerBannersActivos() {
  try {
    const banners = await prisma.banner.findMany({
      where: { activo: true },
      orderBy: { orden: 'asc' },
      include: {
        admin: {
          select: { id: true, nombre: true, telefono: true }
        }
      }
    })
    return banners
  } catch (error) {
    console.error('Error al obtener banners activos:', error)
    throw error
  }
}

/**
 * Obtiene todos los banners (activos e inactivos) — para el panel admin
 * @returns {Promise<Array>}
 */
async function obtenerTodosLosBanners() {
  try {
    const banners = await prisma.banner.findMany({
      orderBy: [{ activo: 'desc' }, { orden: 'asc' }],
      include: {
        admin: {
          select: { id: true, nombre: true, telefono: true }
        }
      }
    })
    return banners
  } catch (error) {
    console.error('Error al obtener todos los banners:', error)
    throw error
  }
}

/**
 * Sube un nuevo banner sin desactivar los anteriores.
 * El orden se asigna al final de la lista activa.
 * @param {string} imagenUrl URL de la imagen
 * @param {number} adminId   ID del admin que sube
 * @returns {Promise<Object>} El nuevo banner creado
 */
async function subirBanner(imagenUrl, adminId) {
  try {
    // Calcular el siguiente orden
    const ultimo = await prisma.banner.findFirst({
      where: { activo: true },
      orderBy: { orden: 'desc' }
    })
    const siguienteOrden = ultimo ? ultimo.orden + 1 : 0

    const nuevoBanner = await prisma.banner.create({
      data: {
        imagenUrl,
        activo: true,
        orden: siguienteOrden,
        subidoPor: adminId
      },
      include: {
        admin: {
          select: { id: true, nombre: true, telefono: true }
        }
      }
    })

    return nuevoBanner
  } catch (error) {
    console.error('Error al subir banner:', error)
    throw error
  }
}

/**
 * Desactiva un banner específico
 * @param {number} id      ID del banner
 * @returns {Promise<Object>} El banner desactivado
 */
async function desactivarBanner(id) {
  try {
    const bannerDesactivado = await prisma.banner.update({
      where: { id: parseInt(id) },
      data: { activo: false },
      include: {
        admin: {
          select: { id: true, nombre: true, telefono: true }
        }
      }
    })
    return bannerDesactivado
  } catch (error) {
    console.error('Error al desactivar banner:', error)
    throw error
  }
}

/**
 * Actualiza los campos editables de un banner.
 * @param {number|string} id ID del banner
 * @param {Object} datos Campos a actualizar
 * @returns {Promise<Object>} El banner actualizado
 */
async function actualizarBanner(id, datos) {
  try {
    const idNum = parseInt(id)
    const updateData = {}

    if (datos.imagenUrl !== undefined) {
      updateData.imagenUrl = datos.imagenUrl
    }
    if (datos.activo !== undefined) {
      updateData.activo = Boolean(datos.activo)
    }

    const bannerActualizado = await prisma.banner.update({
      where: { id: idNum },
      data: updateData,
      include: {
        admin: {
          select: { id: true, nombre: true, telefono: true }
        }
      }
    })

    return bannerActualizado
  } catch (error) {
    console.error('Error al actualizar banner:', error)
    throw error
  }
}

/**
 * Reordena los banners activos dado un array de IDs en el nuevo orden.
 * @param {number[]} ids Array de IDs en el orden deseado
 * @returns {Promise<void>}
 */
async function reordenarBanners(ids) {
  try {
    await Promise.all(
      ids.map((id, index) =>
        prisma.banner.update({
          where: { id: parseInt(id) },
          data: { orden: index }
        })
      )
    )
  } catch (error) {
    console.error('Error al reordenar banners:', error)
    throw error
  }
}

async function obtenerBannerPorId(id) {
  return prisma.banner.findUnique({ where: { id: Number(id) } })
}
module.exports = {
  obtenerBannerPorId,
  obtenerBannersActivos,
  obtenerTodosLosBanners,
  subirBanner,
  desactivarBanner,
  actualizarBanner,
  reordenarBanners
}