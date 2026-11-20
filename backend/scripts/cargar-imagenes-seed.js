#!/usr/bin/env node
/** Instala banners PROPIOS aprobados, sin sobreescribir el volumen ni ejecutarse en producción. */
const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const { uploadsDir } = require('../src/config/env')

async function instalarArchivo(origen, destino) {
  const datos = await fs.readFile(origen)
  await fs.mkdir(path.dirname(destino), { recursive: true })
  try {
    const existente = await fs.readFile(destino)
    if (crypto.timingSafeEqual(crypto.createHash('sha256').update(existente).digest(),
                               crypto.createHash('sha256').update(datos).digest())) return 'igual'
    throw new Error('La imagen existente tiene contenido distinto: no se sobrescribirá')
  } catch (error) {
    if (error.code !== 'ENOENT') throw error
  }
  await fs.writeFile(destino, datos, { flag: 'wx' })
  return 'creado'
}
async function ejecutar({ prisma, telefono, carpetaSemillas = path.join(__dirname, '..', 'seed-images') }) {
  if (process.env.NODE_ENV === 'production') throw new Error('El seed de imágenes está prohibido en producción')
  if (!/^\d{6,15}$/.test(telefono || '')) throw new Error('Define SEED_IMAGES_ADMIN_PHONE para asociar los banners')
  const admin = await prisma.usuario.findUnique({ where: { telefono } })
  if (!admin || admin.rol !== 'ADMIN') throw new Error('Se requiere un administrador existente')
  let archivosNuevos = 0, registrosNuevos = 0
  const lista = (await fs.readdir(path.join(carpetaSemillas, 'banner'))).filter(n => /^banner-propio-\d{2}-1\.webp$/.test(n)).sort()
  for (const archivo of lista) {
    const url = `/uploads/banner/${archivo}`
    const origen = path.join(carpetaSemillas, 'banner', archivo)
    const destino = path.join(uploadsDir, 'banner', archivo)
    if (await instalarArchivo(origen, destino) === 'creado') archivosNuevos++
    const origenMini = path.join(carpetaSemillas, 'banner', 'thumbs', archivo)
    const destinoMini = path.join(uploadsDir, 'banner', 'thumbs', archivo)
    if (await instalarArchivo(origenMini, destinoMini) === 'creado') archivosNuevos++
    if (!await prisma.banner.findFirst({ where: { imagenUrl: url } })) {
      const ultimo = await prisma.banner.findFirst({ orderBy: { orden: 'desc' } })
      await prisma.banner.create({ data: { imagenUrl: url, activo: true, subidoPor: admin.id, orden: (ultimo?.orden ?? -1) + 1 } })
      registrosNuevos++
    }
  }
  // Instalar catálogo de productos y miniaturas si existen en seed-images
  const dirProductos = path.join(carpetaSemillas, 'productos')
  try {
    const prods = await fs.readdir(dirProductos)
    for (const archivo of prods) {
      const origen = path.join(dirProductos, archivo)
      const st = await fs.stat(origen)
      if (st.isFile()) {
        const destino = path.join(uploadsDir, 'productos', archivo)
        if (await instalarArchivo(origen, destino) === 'creado') archivosNuevos++
      }
    }
    const dirThumbs = path.join(dirProductos, 'thumbs')
    const thumbs = await fs.readdir(dirThumbs).catch(() => [])
    for (const thumb of thumbs) {
      const origenThumb = path.join(dirThumbs, thumb)
      const st = await fs.stat(origenThumb)
      if (st.isFile()) {
        const destinoThumb = path.join(uploadsDir, 'productos', 'thumbs', thumb)
        if (await instalarArchivo(origenThumb, destinoThumb) === 'creado') archivosNuevos++
      }
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
  }

  // Instalar fotos institucionales (Sobre Nosotros)
  const dirSobreNosotros = path.join(carpetaSemillas, 'sobre-nosotros')
  try {
    const snFiles = await fs.readdir(dirSobreNosotros)
    for (const sn of snFiles) {
      if (sn.endsWith('.jpeg') || sn.endsWith('.jpg') || sn.endsWith('.webp') || sn.endsWith('.png')) {
        const origen = path.join(dirSobreNosotros, sn)
        const st = await fs.stat(origen)
        if (st.isFile()) {
          const destino = path.join(uploadsDir, 'sobre-nosotros', sn)
          if (await instalarArchivo(origen, destino) === 'creado') archivosNuevos++
        }
      }
    }
  } catch (err) {
    if (err.code !== 'ENOENT') throw err
  }
  return { archivosNuevos, registrosNuevos }
}
if (require.main === module) {
  const prisma = require('../src/config/database')
  ejecutar({ prisma, telefono: process.env.SEED_IMAGES_ADMIN_PHONE })
    .then(r => console.log(`Imágenes verificadas. Archivos nuevos: ${r.archivosNuevos}; banners nuevos: ${r.registrosNuevos}.`))
    .catch(e => { console.error('Error de seed de imágenes:', e.message); process.exitCode = 1 })
    .finally(() => prisma.$disconnect())
}
module.exports = { instalarArchivo, ejecutar }
