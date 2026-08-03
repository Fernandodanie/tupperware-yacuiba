const fs = require('fs')
const path = require('path')
const multer = require('multer')

fs.mkdirSync('uploads/banner', { recursive: true })
fs.mkdirSync('uploads/productos', { recursive: true })
fs.mkdirSync('uploads/sobre-nosotros', { recursive: true })

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    if (file.fieldname === 'banner') {
      cb(null, 'uploads/banner')
    } else if (file.fieldname === 'fotos') {
      cb(null, 'uploads/productos')
    } else if (file.fieldname === 'imagen') {
      cb(null, 'uploads/sobre-nosotros')
    } else {
      cb(new Error('Destino no configurado'), null)
    }
  },
  filename: (req, file, cb) => {
    const safeName = file.originalname.replace(/\s+/g, '_')
    cb(null, `${Date.now()}-${safeName}`)
  }
})

const fileFilter = (req, file, cb) => {
  if (file.mimetype === 'image/jpeg' || file.mimetype === 'image/png') {
    cb(null, true)
  } else {
    cb(new Error('Solo se permiten imágenes JPG y PNG'))
  }
}

const upload = multer({
  storage,
  fileFilter,
  limits: { fileSize: 5 * 1024 * 1024 }
})

const uploadBanner = upload.single('banner')
const uploadFotos = upload.array('fotos', 6)
const uploadSobreNosotros = upload.single('imagen')

module.exports = { uploadBanner, uploadFotos, uploadSobreNosotros }
