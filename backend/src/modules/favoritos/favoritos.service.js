const prisma = require('../../config/database')

if (process.env.NODE_ENV === 'test') {
  const { users } = require('../auth/test-store')
  const favoritos = new Map()
  let nextFavId = 1

  async function listar(usuarioId) {
    return Array.from(favoritos.values())
      .filter(f => f.usuarioId === usuarioId)
      .map(f => ({
        id: f.id,
        productoId: f.productoId,
        createdAt: f.createdAt,
        producto: {
          id: f.productoId,
          nombre: `Producto ${f.productoId}`,
          categoria: null
        }
      }))
      .sort((a, b) => b.id - a.id)
  }

  async function crear(usuarioId, productoId) {
    if (!users.has(usuarioId)) {
      throw new Error('Usuario no encontrado')
    }

    const exists = Array.from(favoritos.values()).some(
      f => f.usuarioId === usuarioId && f.productoId === productoId
    )
    if (exists) {
      const err = new Error('Favorito duplicado')
      err.code = 'FAV_DUP'
      throw err
    }

    const favorito = {
      id: nextFavId++,
      usuarioId,
      productoId,
      createdAt: new Date()
    }
    favoritos.set(favorito.id, favorito)
    return favorito
  }

  async function eliminar(usuarioId, productoId) {
    const entry = Array.from(favoritos.values()).find(
      f => f.usuarioId === usuarioId && f.productoId === productoId
    )
    if (!entry) return false
    favoritos.delete(entry.id)
    return true
  }

  module.exports = { listar, crear, eliminar }
} else {
  async function listar(usuarioId) {
    return prisma.favorito.findMany({
      where: { usuarioId },
      include: { producto: true },
      orderBy: { createdAt: 'desc' }
    })
  }

  async function crear(usuarioId, productoId) {
    try {
      return await prisma.favorito.create({
        data: {
          usuarioId,
          productoId
        }
      })
    } catch (err) {
      if (err.code === 'P2002') {
        const error = new Error('Favorito duplicado')
        error.code = 'FAV_DUP'
        throw error
      }
      throw err
    }
  }

  async function eliminar(usuarioId, productoId) {
    const favorito = await prisma.favorito.findFirst({
      where: { usuarioId, productoId }
    })
    if (!favorito) return false
    await prisma.favorito.delete({ where: { id: favorito.id } })
    return true
  }

  module.exports = { listar, crear, eliminar }
}
