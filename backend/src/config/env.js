// Las variables del contenedor prevalecen sobre el archivo local de la raíz.
const path = require('path')
require('dotenv').config({ path: path.resolve(__dirname, '../../../.env'), quiet: process.env.NODE_ENV === 'production' })

module.exports = {
  uploadsDir: path.resolve(process.env.UPLOADS_DIR || path.resolve(__dirname, '../../../uploads')),
  frontendDir: path.resolve(__dirname, '../../../frontend')
}
