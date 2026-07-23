const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const prisma = require('../../config/database')

// In test environment use an in-memory store to avoid touching real DB
if (process.env.NODE_ENV === 'test') {
	const { users, getNextId } = require('./test-store')

	async function register({ nombre, telefono, password }) {
		if (Array.from(users.values()).some(u => u.telefono === telefono)) {
			const err = new Error('Teléfono ya registrado')
			err.code = 'TEL_DUP'
			throw err
		}
		const hashed = await bcrypt.hash(password, 10)
		const id = getNextId()
		const usuario = { id, nombre, telefono, password: hashed, rol: 'CLIENTE', creadoEn: new Date() }
		users.set(id, usuario)
		const token = jwt.sign({ id: usuario.id, nombre: usuario.nombre, rol: usuario.rol }, process.env.JWT_SECRET, { expiresIn: '7d' })
		return { token, usuario: { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol } }
	}

	async function login(telefono, password) {
		const usuario = Array.from(users.values()).find(u => u.telefono === telefono)
		if (!usuario) return null
		const ok = await bcrypt.compare(password, usuario.password)
		if (!ok) return null
		const token = jwt.sign({ id: usuario.id, nombre: usuario.nombre, rol: usuario.rol }, process.env.JWT_SECRET, { expiresIn: '7d' })
		return { token, usuario: { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol } }
	}

	module.exports = { register, login }
} else {
	async function register({ nombre, telefono, password }) {
		const exists = await prisma.usuario.findUnique({ where: { telefono } })
		if (exists) {
			const err = new Error('Teléfono ya registrado')
			err.code = 'TEL_DUP'
			throw err
		}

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
}
