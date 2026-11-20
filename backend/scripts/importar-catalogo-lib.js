'use strict'
/* Importador CSV sin dependencias extra. Ningún dato personal forma parte de este contrato. */
const fs = require('node:fs/promises')
const path = require('node:path')
const { Buffer } = require('node:buffer')
const COLUMNAS = ['nombre', 'descripcion', 'precio', 'stock', 'categoria', 'estado', 'foto']
const ESTADOS = new Set(['ACTIVO', 'BORRADOR'])

function parseCSV(texto) {
  const filas = []; let campo = '', fila = [], comillas = false
  const s = String(texto).replace(/^\uFEFF/, '')
  for (let i = 0; i < s.length; i++) {
    const c = s[i]
    if (c === '"') {
      if (comillas && s[i + 1] === '"') { campo += '"'; i++ }
      else if (!comillas && campo !== '') throw new Error(`CSV: comillas inesperadas (posición ${i})`)
      else comillas = !comillas
    } else if (comillas) campo += c
    else if (c === ',') { fila.push(campo); campo = '' }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++
      fila.push(campo); campo = ''
      if (fila.some(x => x.trim() !== '')) filas.push(fila)
      fila = []
    } else campo += c
  }
  if (comillas) throw new Error('CSV: faltan comillas de cierre')
  if (campo || fila.length) { fila.push(campo); filas.push(fila) }
  return filas
}
function esSubruta(root, full) {
  const rel = path.relative(root, full)
  return rel && rel !== '..' && !rel.startsWith(`..${path.sep}`) && !path.isAbsolute(rel)
}
function validarFoto(foto, base) {
  if (!foto) return null
  const normal = foto.replace(/\\/g, '/')
  if (path.isAbsolute(normal) || !/^fotos\/[a-z0-9_./-]+\.(jpe?g|png|webp)$/i.test(normal)) {
    throw new Error('La foto debe ser relativa y estar dentro de fotos/ (JPEG, PNG o WebP)')
  }
  const completo = path.resolve(base, normal)
  if (!esSubruta(path.resolve(base), completo)) throw new Error('La foto sale de la carpeta del CSV')
  return completo
}
function validarFilas(texto, carpeta) {
  const csv = parseCSV(texto)
  if (!csv.length) throw new Error('CSV vacío')
  const cabecera = csv.shift().map(x => x.trim().toLowerCase())
  if (cabecera.join(',') !== COLUMNAS.join(',')) throw new Error(`Cabecera incorrecta; se espera: ${COLUMNAS.join(',')}`)
  const errores = [], filas = [], claves = new Set()
  csv.forEach((columnas, idx) => {
    const numero = idx + 2
    const faltas = []
    if (columnas.length !== COLUMNAS.length) { errores.push(`Fila ${numero}: se requieren ${COLUMNAS.length} columnas`); return }
    const [nombre0, descripcion0, precio0, stock0, categoria0, estado0, foto0] = columnas.map(x => x.trim())
    if (!nombre0 || nombre0.length > 150) faltas.push('nombre vacío o demasiado largo')
    if (!descripcion0 || descripcion0.length > 3000) faltas.push('descripción vacía o demasiado larga')
    if (!categoria0 || categoria0.length > 100) faltas.push('categoría vacía o demasiado larga')
    if (!/^(?:0|[1-9]\d*)(?:\.\d{1,2})?$/.test(precio0) || Number(precio0) <= 0 || Number(precio0) > 100000) faltas.push('precio debe ser mayor que 0, hasta 2 decimales')
    if (!/^(0|[1-9]\d*)$/.test(stock0) || Number(stock0) > 1000000) faltas.push('stock debe ser entero no negativo')
    const estado = estado0.toUpperCase()
    if (!ESTADOS.has(estado)) faltas.push('estado debe ser ACTIVO o BORRADOR')
    let foto = null
    try { foto = validarFoto(foto0, carpeta) } catch (e) { faltas.push(e.message) }
    const clave = `${categoria0.toLocaleLowerCase('es')}|${nombre0.toLocaleLowerCase('es')}`
    if (claves.has(clave)) faltas.push('nombre + categoría repetidos dentro del archivo')
    claves.add(clave)
    if (faltas.length) errores.push(`Fila ${numero}: ${faltas.join('; ')}`)
    else filas.push({ nombre: nombre0, descripcion: descripcion0, precio: Number(precio0), stock: Number(stock0), categoria: categoria0, estado, foto, numero })
  })
  return { filas, errores }
}
async function comprobarFotos(filas) {
  const errores = []
  for (const fila of filas) {
    if (!fila.foto) continue
    try {
      const st = await fs.lstat(fila.foto)
      const resolved = await fs.realpath(fila.foto)
      const carpetaReal = await fs.realpath(path.dirname(path.dirname(fila.foto)))
      if (!esSubruta(carpetaReal, resolved) || !resolved.startsWith(path.join(carpetaReal,'fotos')+path.sep)) throw new Error('foto resuelta fuera de fotos/')
      if (!st.isFile() || st.isSymbolicLink() || st.size > 10 * 1024 * 1024 || st.size < 12) throw new Error('foto inexistente, demasiado grande o no regular')
      const f = await fs.open(fila.foto, 'r')
      let bytes
      try { const buf = Buffer.alloc(12); await f.read(buf, 0, 12, 0); bytes = buf } finally { await f.close() }
      const real = formatoFoto(bytes)
      if (!real || !fila.foto.toLowerCase().endsWith('.' + (real === 'jpeg' ? 'jpg' : real)) && !(real === 'jpeg' && /\.jpeg$/i.test(fila.foto))) throw new Error('el contenido no coincide con la extensión de la foto')
    } catch (e) { errores.push(`Fila ${fila.numero}: ${e.message}`) }
  }
  return errores
}
function formatoFoto(b) {
  if (b[0] === 255 && b[1] === 216 && b[2] === 255) return 'jpeg'
  if (b.subarray(0,8).equals(Buffer.from([137,80,78,71,13,10,26,10]))) return 'png'
  if (b.toString('ascii',0,4)==='RIFF'&&b.toString('ascii',8,12)==='WEBP') return 'webp'
  return null
}
async function importar(filas, { prisma, adminId, guardarImagen, eliminarImagenLocal }) {
  if (!prisma || !guardarImagen || !eliminarImagenLocal) throw new Error('Dependencias incompletas')
  const admin = await prisma.usuario.findUnique({ where: { id: adminId } })
  if (!admin || admin.rol !== 'ADMIN') throw new Error('El ID indicado debe pertenecer a un ADMIN real')
  const todas = await prisma.categoria.findMany()
  const mapa = new Map(todas.map(x => [x.nombre.toLocaleLowerCase('es'), x]))
  const resultados = { nuevos: 0, actualizados: 0, sinCambios: 0, categoriasCreadas: 0, fotosCargadas: 0 }
  for (const fila of filas) {
    const key = fila.categoria.toLocaleLowerCase('es')
    let cat = mapa.get(key)
    if (!cat) {
      cat = await prisma.categoria.create({ data: { nombre: fila.categoria } })
      mapa.set(key, cat)
      resultados.categoriasCreadas++
    }
    let producto = await prisma.producto.findFirst({ where: { categoriaId: cat.id, nombre: { equals: fila.nombre, mode: 'insensitive' } }, include: { fotos: true } })
    // Reorganizar una ficha existente sin duplicar su ID, favoritos ni historial de pedidos.
    // Una coincidencia por nombre en varias categorías es ambigua: se detiene para revisión.
    if (!producto && typeof prisma.producto.findMany === 'function') {
      const coincidencias = await prisma.producto.findMany({
        where: { nombre: { equals: fila.nombre, mode: 'insensitive' } },
        include: { fotos: true }
      })
      if (coincidencias.length > 1) {
        throw new Error(`Fila ${fila.numero}: producto con nombre repetido en varias categorías; resolver manualmente`)
      }
      if (coincidencias.length === 1) producto = coincidencias[0]
    }
    if (producto && producto.estado === 'ELIMINADO') throw new Error(`Fila ${fila.numero}: ya existe un producto eliminado; resolverlo manualmente antes de importar`)
    if (!producto) {
      producto = await prisma.producto.create({ data: { nombre: fila.nombre, descripcion: fila.descripcion, precio: fila.precio, stock: fila.stock, estado: fila.estado, categoriaId: cat.id, creadoPor: adminId }, include: { fotos: true } })
      resultados.nuevos++
    } else {
      const cambios = {}
      if (producto.categoriaId !== cat.id) cambios.categoriaId = cat.id
      for (const k of ['descripcion','precio','stock','estado']) if (producto[k] !== fila[k]) cambios[k] = fila[k]
      if (Object.keys(cambios).length) { await prisma.producto.update({ where: { id: producto.id }, data: cambios }); resultados.actualizados++ }
      else resultados.sinCambios++
    }
    if (fila.foto && (!producto.fotos || !producto.fotos.length)) {
      const original = await fs.readFile(fila.foto)
      const real = formatoFoto(original)
      const mime = real === 'jpeg' ? 'image/jpeg' : `image/${real}`
      const guardada = await guardarImagen({ buffer: original, size: original.length, mimetype: mime }, 'fotos')
      try {
        await prisma.fotoProducto.create({ data: { productoId: producto.id, url: guardada.url, orden: 0 } })
        resultados.fotosCargadas++
      } catch (error) { await eliminarImagenLocal(guardada.url); throw error }
    }
  }
  return resultados
}
module.exports = { parseCSV, validarFilas, comprobarFotos, importar, formatoFoto, COLUMNAS }
