/** Validación por contenido, conversión WebP y borrado controlado de imágenes locales. */
const fs = require('node:fs/promises')
const path = require('node:path')
const crypto = require('node:crypto')
const sharp = require('sharp')
const { uploadsDir } = require('../config/env')

const FORMATOS = { jpeg: 'image/jpeg', png: 'image/png', webp: 'image/webp' }
const TIPOS = {
  banner: { carpeta: 'banner', width: 1920, height: 1080, max: 250 * 1024 },
  fotos: { carpeta: 'productos', width: 1200, max: 200 * 1024 },
  imagen: { carpeta: 'sobre-nosotros', width: 1200, max: 200 * 1024 }
}
const MAX_PIXELES = 30_000_000

function errorImagen(mensaje, status = 400) {
  const error = new Error(mensaje)
  error.status = status
  return error
}
function formatoReal(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length < 12) return null
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) return 'jpeg'
  if (buffer.subarray(0, 8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'png'
  if (buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP') return 'webp'
  return null
}
async function codificar(buffer, tipo, anchoMax, altoMax, bytesMax) {
  let factor = 1
  for (let intento = 0; intento < 7; intento++) {
    const dimensiones = altoMax
      ? { width: Math.round(anchoMax * factor), height: Math.round(altoMax * factor), fit: 'cover', position: 'centre', withoutEnlargement: true }
      : { width: Math.round(anchoMax * factor), withoutEnlargement: true, fit: 'inside' }
    for (const calidad of [80, 72, 64, 56, 48, 40]) {
      const salida = await sharp(buffer, { limitInputPixels: MAX_PIXELES, failOn: 'error' })
        .rotate() // respeta orientación EXIF y la elimina en la exportación
        .toColourspace('srgb') // aplica conversión ICC, p.ej. Display P3 de iPhone
        .flatten({ background: '#FDFAF6' })
        .resize(dimensiones)
        .webp({ quality: calidad, effort: 5 })
        .toBuffer()
      if (salida.length <= bytesMax) return salida
    }
    factor *= 0.85
  }
  throw errorImagen(`No se pudo comprimir la imagen de ${tipo} dentro de los límites establecidos`)
}
async function escrituraNueva(destino, bytes) {
  await fs.mkdir(path.dirname(destino), { recursive: true })
  await fs.writeFile(destino, bytes, { flag: 'wx', mode: 0o644 })
}
async function guardarImagen(file, tipo) {
  const regla = TIPOS[tipo]
  if (!regla) throw errorImagen('Destino de imagen no permitido')
  if (!file || !file.buffer || file.size > 10 * 1024 * 1024) throw errorImagen('Imagen ausente o demasiado grande')
  const real = formatoReal(file.buffer)
  if (!real || file.mimetype !== FORMATOS[real]) throw errorImagen('Solo se aceptan JPEG, PNG y WebP reales; el tipo debe coincidir')
  let metadatos
  try { metadatos = await sharp(file.buffer, { limitInputPixels: MAX_PIXELES }).metadata() }
  catch { throw errorImagen('Imagen corrupta, peligrosa o demasiado grande') }
  if (!FORMATOS[metadatos.format] || metadatos.format !== real ||
      !metadatos.width || !metadatos.height ||
      metadatos.width * metadatos.height > MAX_PIXELES ||
      (metadatos.pages && metadatos.pages > 1)) {
    throw errorImagen('Formato, dimensiones o número de fotogramas no permitido')
  }
  let grande, miniatura
  try {
    grande = await codificar(file.buffer, tipo, regla.width, regla.height, regla.max)
    miniatura = await codificar(file.buffer, tipo, 400, regla.height ? 225 : null, 40 * 1024)
  } catch (e) {
    if (e.status) throw e
    throw errorImagen('No se pudo interpretar o procesar la imagen')
  }
  const nombre = `${crypto.randomUUID()}.webp`
  const carpeta = path.join(uploadsDir, regla.carpeta)
  const principal = path.join(carpeta, nombre)
  const mini = path.join(carpeta, 'thumbs', nombre)
  try {
    await escrituraNueva(principal, grande)
    await escrituraNueva(mini, miniatura)
  } catch (e) {
    await Promise.allSettled([fs.unlink(principal), fs.unlink(mini)])
    throw errorImagen('No se pudo almacenar la imagen')
  }
  return {
    filename: nombre,
    url: `/uploads/${regla.carpeta}/${nombre}`,
    thumbUrl: `/uploads/${regla.carpeta}/thumbs/${nombre}`,
    size: grande.length
  }
}
function rutaSegura(url) {
  if (typeof url !== 'string' || !url.startsWith('/uploads/')) return null
  const match = /^\/uploads\/(banner|productos|sobre-nosotros)\/([a-zA-Z0-9_-]+\.(?:webp|png|jpe?g))$/.exec(url)
  if (!match) return null
  return { dir: match[1], nombre: match[2] }
}
async function eliminarImagenLocal(url) {
  const ruta = rutaSegura(url)
  if (!ruta) return false // jamás borrar URLs externas, nombres arbitrarios ni rutas heredadas dudosas
  const carpeta = path.join(uploadsDir, ruta.dir)
  await Promise.allSettled([
    fs.unlink(path.join(carpeta, ruta.nombre)),
    fs.unlink(path.join(carpeta, 'thumbs', ruta.nombre))
  ])
  return true
}
async function limpiarSubidas(req) {
  const ficheros = (req.files || []).concat(req.file ? [req.file] : [])
  await Promise.all(ficheros.map(f => eliminarImagenLocal(f.url)))
}
module.exports = { guardarImagen, eliminarImagenLocal, limpiarSubidas, formatoReal, TIPOS, MAX_PIXELES }
