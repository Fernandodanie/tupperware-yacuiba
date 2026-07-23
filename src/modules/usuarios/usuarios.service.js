const prisma = require('../../config/database')

if (process.env.NODE_ENV === 'test') {
	const { users } = require('../auth/test-store')

	async function getProfile(userId) {
		const user = users.get(userId)
		if (!user) return null
		return {
			id: user.id,
			nombre: user.nombre,
			telefono: user.telefono,
			rol: user.rol,
			creadoEn: user.creadoEn
		}
	}

	async function updateProfile(userId, { nombre, telefono }) {
		const user = users.get(userId)
		if (!user) return null

		if (telefono && telefono !== user.telefono) {
			const existing = Array.from(users.values()).find(u => u.telefono === telefono)
			if (existing) {
				const err = new Error('Teléfono ya está en uso')
				err.code = 'TEL_IN_USE'
				throw err
			}
		}

		if (nombre) user.nombre = nombre
		if (telefono) user.telefono = telefono
		users.set(userId, user)

		return {
			id: user.id,
			nombre: user.nombre,
			telefono: user.telefono,
			rol: user.rol,
			creadoEn: user.creadoEn
		}
	}

	module.exports = { getProfile, updateProfile }
} else {
	async function getProfile(userId) {
		const user = await prisma.usuario.findUnique({
			where: { id: userId },
			select: {
				id: true,
				nombre: true,
				telefono: true,
				rol: true,
				creadoEn: true
			}
		})
		return user
	}

	async function updateProfile(userId, { nombre, telefono }) {
		if (telefono) {
			const existing = await prisma.usuario.findUnique({ where: { telefono } })
			if (existing && existing.id !== userId) {
				const err = new Error('Teléfono ya está en uso')
				err.code = 'TEL_IN_USE'
				throw err
			}
		}

		const user = await prisma.usuario.update({
			where: { id: userId },
			data: {
				...(nombre && { nombre }),
				...(telefono && { telefono })
			},
			select: {
				id: true,
				nombre: true,
				telefono: true,
				rol: true,
				creadoEn: true
			}
		})
		return user
	}

	module.exports = { getProfile, updateProfile }
}
