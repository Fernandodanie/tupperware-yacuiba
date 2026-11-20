/** Solo administra la memoria temporal; la imagen publicada se genera con sharp. */
const multer = require('multer')
const { limitarSubida } = require('../middlewares/limites-publicos')
const { guardarImagen, eliminarImagenLocal } = require('../services/imagen-archivo')
function middleware(campo, maximo, tipo) {
  const recibir = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024, files: maximo, fields: 25 },
    fileFilter: (_, archivo, cb) => {
      if (!['image/jpeg','image/png','image/webp'].includes(archivo.mimetype)) {
        const error = new Error('Tipo declarado no permitido: usa JPEG, PNG o WebP')
        error.status = 400
        return cb(error)
      }
      cb(null, true)
    }
  })[maximo === 1 ? 'single' : 'array'](campo, maximo)
  return (req, res, next) => {
    limitarSubida(req, res, () => recibir(req, res, async error => {
      if (error) return res.status(400).json({ error: error.code === 'LIMIT_FILE_SIZE' ? 'Archivo de imagen demasiado grande (máximo 10 MiB)' : (error.status ? error.message : 'No se pudo recibir la imagen: comprueba el tamaño y el formato') })
      const originales = maximo === 1 ? (req.file ? [req.file] : []) : (req.files || [])
      const procesadas = []
      try {
        for (const original of originales) {
          const resultado = await guardarImagen(original, tipo)
          procesadas.push(resultado)
          // Conservar el contrato anterior: filename/url y req.file(s) para los controladores.
          Object.assign(original, resultado)
          delete original.buffer // no conservar bytes del original en memoria
        }
        next()
      } catch (e) {
        await Promise.all(procesadas.map(f => eliminarImagenLocal(f.url)))
        res.status(e.status || 400).json({ error: e.status ? e.message : 'No se pudo procesar la imagen' })
      }
    }))
  }
}
module.exports = {
  uploadBanner: middleware('banner', 1, 'banner'),
  uploadFotos: middleware('fotos', 6, 'fotos'),
  uploadSobreNosotros: middleware('imagen', 1, 'imagen')
}
