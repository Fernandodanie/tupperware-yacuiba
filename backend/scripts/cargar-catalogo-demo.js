#!/usr/bin/env node
'use strict'
/**
 * Carga reproducible del catálogo comercial de demostración (54 productos).
 * Datos exclusivamente comerciales y autorizados. Cero datos personales.
 * Operación 100% idempotente: no duplica registros al reejecutarse.
 */
const fs = require('node:fs')
const path = require('node:path')

async function ejecutar(prisma, archivoJson) {
  const rutaCatalogo = archivoJson || path.join(__dirname, '../prisma/catalogo-demo-54.json')
  if (!fs.existsSync(rutaCatalogo)) {
    throw new Error(`No se encontró el archivo de catálogo: ${rutaCatalogo}`)
  }

  const data = JSON.parse(fs.readFileSync(rutaCatalogo, 'utf8'))
  if (!data.productos || !Array.isArray(data.productos)) {
    throw new Error('Formato inválido: se esperaba un arreglo "productos"')
  }

  // 1. Obtener o verificar usuario administrador para auditoría/creadoPor
  let admin = await prisma.usuario.findFirst({ where: { rol: 'ADMIN' }, orderBy: { id: 'asc' } })
  if (!admin) {
    // Si aún no se creó el admin del seed, buscar cualquier usuario o esperar
    admin = await prisma.usuario.findFirst({ orderBy: { id: 'asc' } })
  }
  const adminId = admin?.id ?? 1

  // 2. Upsert de las categorías del catálogo
  const mapaCategorias = new Map()
  for (const catNombre of data.categorias) {
    const cat = await prisma.categoria.upsert({
      where: { nombre: catNombre },
      update: {},
      create: { nombre: catNombre }
    })
    mapaCategorias.set(catNombre, cat.id)
  }

  let productosNuevos = 0
  let productosActualizados = 0
  let fotosVinculadas = 0

  // 3. Procesar los productos de forma transaccional o secuencial idempotente
  for (const p of data.productos) {
    const categoriaId = mapaCategorias.get(p.categoria)
    if (!categoriaId) {
      console.warn(`Categoría no encontrada para producto: ${p.nombre} (${p.categoria})`)
      continue
    }

    // Buscar si ya existe por nombre exacto en esa categoría
    let producto = await prisma.producto.findFirst({
      where: {
        nombre: p.nombre,
        categoriaId: categoriaId
      }
    })

    if (!producto) {
      producto = await prisma.producto.create({
        data: {
          nombre: p.nombre,
          descripcion: p.descripcion,
          precio: p.precio,
          stock: p.stock,
          estado: p.estado || 'ACTIVO',
          categoriaId: categoriaId,
          creadoPor: adminId
        }
      })
      productosNuevos++
    } else {
      producto = await prisma.producto.update({
        where: { id: producto.id },
        data: {
          descripcion: p.descripcion,
          precio: p.precio,
          stock: p.stock,
          estado: p.estado || 'ACTIVO'
        }
      })
      productosActualizados++
    }

    // 4. Vincular fotografías correspondientes
    if (Array.isArray(p.fotos)) {
      for (const f of p.fotos) {
        const fotoExistente = await prisma.fotoProducto.findFirst({
          where: {
            productoId: producto.id,
            url: f.url
          }
        })

        if (!fotoExistente) {
          await prisma.fotoProducto.create({
            data: {
              productoId: producto.id,
              url: f.url,
              orden: f.orden ?? 0
            }
          })
          fotosVinculadas++
        }
      }
    }
  }

  return {
    totalProductos: data.productos.length,
    productosNuevos,
    productosActualizados,
    fotosVinculadas
  }
}

if (require.main === module) {
  const prisma = require('../src/config/database')
  ejecutar(prisma)
    .then(r => {
      console.log(`Catálogo procesado con éxito: ${r.totalProductos} productos procesados (${r.productosNuevos} nuevos, ${r.productosActualizados} existentes actualizados). ${r.fotosVinculadas} fotos vinculadas.`)
    })
    .catch(err => {
      console.error('Error al cargar catálogo demo:', err.message)
      process.exitCode = 1
    })
    .finally(() => prisma.$disconnect())
}

module.exports = { ejecutar }
