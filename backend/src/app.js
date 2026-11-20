const { uploadsDir, frontendDir } = require('./config/env')

const express = require('express')

const app = express()
app.disable('x-powered-by')

const { controlarOrigen } = require('./middlewares/cors-origin')
// Con Nginx en Docker confiamos únicamente en el proxy inmediato.
const saltosProxy = Number(process.env.TRUST_PROXY || 0)
if (saltosProxy === 1 || saltosProxy === 2) app.set('trust proxy', saltosProxy)
const auditMiddleware = require('./middlewares/audit')

app.use(controlarOrigen)
app.use(express.json({ limit: '64kb' }))
app.use(express.urlencoded({ extended: true, limit: '64kb' }))
app.use(auditMiddleware)
app.use(express.static(frontendDir))
app.use('/uploads', express.static(uploadsDir))
app.get('/api/health', (req, res) => res.status(200).json({ status: 'ok' }))

app.use('/api/auth', require('./modules/auth/auth.routes'))
app.use('/api/usuarios', require('./modules/usuarios/usuarios.routes'))
app.use('/api/direcciones', require('./modules/direcciones/direcciones.routes'))
app.use('/api/banner', require('./modules/banner/banner.routes'))
app.use('/api/categorias', require('./modules/categorias/categorias.routes'))
app.use('/api/productos/relacionados', require('./modules/inteligencia/relacionados.routes'))
app.use('/api/productos', require('./modules/productos/productos.routes'))
app.use('/api/favoritos', require('./modules/favoritos/favoritos.routes'))
app.use('/api/cupones', require('./modules/cupones/cupones.routes'))
app.use('/api/pedidos', require('./modules/pedidos/pedidos.routes'))
app.use('/api/sobre-nosotros', require('./modules/sobre-nosotros/sobre-nosotros.routes'))
app.use('/api/faq', require('./modules/faq/faq.routes'))
app.use('/api/faqs', require('./modules/faq/faq.routes'))
app.use('/api/admin/logs', require('./modules/auditoria/auditoria.routes'))
app.use('/api/admin/reportes', require('./modules/reportes/reportes.routes'))
app.use('/api/admin/inteligencia',require('./modules/inteligencia/inteligencia.routes'))
app.use('/api/admin/predicciones', require('./modules/predicciones/predicciones.routes'))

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
