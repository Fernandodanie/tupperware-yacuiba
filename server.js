require('dotenv').config()

const app = require('./src/app')

if (process.env.NODE_ENV !== 'production') {
  console.log('SERVER using DATABASE_URL:', process.env.DATABASE_URL)
}

const PORT = process.env.PORT || 3000
app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`)
})

