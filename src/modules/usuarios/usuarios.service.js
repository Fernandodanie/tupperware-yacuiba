const prisma = require('../../config/database')

if (process.env.NODE_ENV === 'test') {
	const { users } = require('../auth/test-store')
	const { __testState } = require('../pedidos/pedidos.service')

	async function listAdminUsers(search = '') {
		const usuarios = Array.from(users.values())
			.filter(user => user.rol === 'CLIENTE')
			.map(user => ({
				id: user.id,
				nombre: user.nombre,
				telefono: user.telefono,
				rol: user.rol,
				creadoEn: user.creadoEn
			}))

		const term = String(search || '').trim().toLowerCase()
		if (!term) {
			return usuarios
		}

		return usuarios.filter(user => {
			const nombre = String(user.nombre || '').toLowerCase()
			const telefono = String(user.telefono || '').toLowerCase()
			return nombre.includes(term) || telefono.includes(term)
		})
	}

	async function getUserOrders(userId) {
		const usuario = users.get(userId)
		if (!usuario) {
			return null
		}

		const pedidos = Array.from(__testState.pedidos.values())
			.filter(pedido => pedido.usuarioId === userId)
			.map(pedido => ({
				id: pedido.id,
				estado: pedido.estado,
				total: pedido.total,
				creadoEn: pedido.creadoEn
			}))

		return {
			usuario: {
				id: usuario.id,
				nombre: usuario.nombre,
				telefono: usuario.telefono,
				rol: usuario.rol,
				creadoEn: usuario.creadoEn
			},
			pedidos
		}
	}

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

	module.exports = { listAdminUsers, getUserOrders, getProfile, updateProfile }
} else {
	async function listAdminUsers(search = '') {
	const users = await prisma.usuario.findMany({
		select: {
			id: true,
			nombre: true,
			telefono: true,
			rol: true,
			creadoEn: true
		},
		orderBy: { id: 'asc' }
	})

	const term = String(search || '').trim().toLowerCase()
	const usuarios = users.filter(user => user.rol === 'CLIENTE')

	if (!term) {
		return usuarios
	}

	return usuarios.filter(user => {
		const nombre = String(user.nombre || '').toLowerCase()
		const telefono = String(user.telefono || '').toLowerCase()
		return nombre.includes(term) || telefono.includes(term)
	})
}

async function getUserOrders(userId) {
	const usuario = await prisma.usuario.findUnique({
		where: { id: userId },
		select: {
			id: true,
			nombre: true,
			telefono: true,
			rol: true,
			creadoEn: true
		}
	})

	if (!usuario) {
		return null
	}

	const pedidos = await prisma.pedido.findMany({
		where: { usuarioId: userId },
		orderBy: { creadoEn: 'desc' },
		select: {
			id: true,
			estado: true,
			total: true,
			creadoEn: true
		}
	})

	return {
		usuario,
		pedidos
	}
}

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

	module.exports = { listAdminUsers, getUserOrders, getProfile, updateProfile }
}
