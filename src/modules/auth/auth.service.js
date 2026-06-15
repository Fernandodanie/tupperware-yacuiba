const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const prisma = require('../../config/database')

async function register({ nombre, telefono, password }) {
	const hashed = await bcrypt.hash(password, 10)
	const usuario = await prisma.usuario.create({
		data: {
			nombre,
			telefono,
			password: hashed,
			rol: 'CLIENTE'
		}
	})

	const token = jwt.sign({ id: usuario.id, nombre: usuario.nombre, rol: usuario.rol }, process.env.JWT_SECRET, { expiresIn: '7d' })

	return { token, usuario: { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol } }
}

async function login(telefono, password) {
	const usuario = await prisma.usuario.findUnique({ where: { telefono } })
	if (!usuario) return null

	const ok = await bcrypt.compare(password, usuario.password)
	if (!ok) return null

	const token = jwt.sign({ id: usuario.id, nombre: usuario.nombre, rol: usuario.rol }, process.env.JWT_SECRET, { expiresIn: '7d' })

	return { token, usuario: { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol } }
}

module.exports = { register, login }
