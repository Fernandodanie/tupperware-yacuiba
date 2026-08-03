require('dotenv').config()

const express = require('express')
const cors = require('cors')

const app = express()
const auditMiddleware = require('./middlewares/audit')

app.use(cors())
app.use(express.json())
app.use(express.urlencoded({ extended: true }))
app.use(auditMiddleware)
app.use(express.static('public'))
app.use('/uploads', express.static('uploads'))

app.use('/api/auth', require('./modules/auth/auth.routes'))
app.use('/api/usuarios', require('./modules/usuarios/usuarios.routes'))
app.use('/api/direcciones', require('./modules/direcciones/direcciones.routes'))
app.use('/api/banner', require('./modules/banner/banner.routes'))
app.use('/api/categorias', require('./modules/categorias/categorias.routes'))
app.use('/api/productos', require('./modules/productos/productos.routes'))
app.use('/api/favoritos', require('./modules/favoritos/favoritos.routes'))
app.use('/api/cupones', require('./modules/cupones/cupones.routes'))
app.use('/api/pedidos', require('./modules/pedidos/pedidos.routes'))
app.use('/api/sobre-nosotros', require('./modules/sobre-nosotros/sobre-nosotros.routes'))
app.use('/api/faq', require('./modules/faq/faq.routes'))
app.use('/api/faqs', require('./modules/faq/faq.routes'))
app.use('/api/admin/logs', require('./modules/auditoria/auditoria.routes'))
app.use('/api/admin/reportes', require('./modules/reportes/reportes.routes'))

app.use((err, req, res, next) => {
  const status = err.status || err.statusCode || 500
  const message = err.message || 'Error interno del servidor'
  res.status(status).json(
    process.env.NODE_ENV === 'development'
      ? { error: message, stack: err.stack }
      : { error: message }
  )
})

module.exports = app
