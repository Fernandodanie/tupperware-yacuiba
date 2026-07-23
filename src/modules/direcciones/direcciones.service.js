const prisma = require('../../config/database')

// In test environment use an in-memory store to avoid touching real DB
if (process.env.NODE_ENV === 'test') {
	const { users, getNextId } = require('../auth/test-store')

	// Create separate test store for direcciones
	const direcciones = new Map()
	let nextDirId = 1

	async function listar(usuarioId) {
		return Array.from(direcciones.values())
			.filter(d => d.usuarioId === usuarioId)
			.sort((a, b) => b.id - a.id)
	}

	async function contar(usuarioId) {
		return (await listar(usuarioId)).length
	}

	async function crear(usuarioId, { alias, calle, referencia, zona }) {
		const count = await contar(usuarioId)
		if (count >= 3) {
			const err = new Error('Máximo 3 direcciones permitidas')
			err.code = 'DIR_LIMIT'
			throw err
		}

		const id = nextDirId++
		const direccion = {
			id,
			usuarioId,
			alias,
			calle,
			referencia,
			zona,
			createdAt: new Date(),
			updatedAt: new Date()
		}
		direcciones.set(id, direccion)
		return direccion
	}

	async function obtener(id, usuarioId) {
		const dir = direcciones.get(id)
		if (!dir || dir.usuarioId !== usuarioId) return null
		return dir
	}

	async function actualizar(id, usuarioId, data) {
		const dir = await obtener(id, usuarioId)
		if (!dir) return null

		const updated = {
			...dir,
			...data,
			updatedAt: new Date()
		}
		direcciones.set(id, updated)
		return updated
	}

	async function eliminar(id, usuarioId) {
		const dir = await obtener(id, usuarioId)
		if (!dir) return false
		direcciones.delete(id)
		return true
	}

	// Export for test cleanup
	global.testDirecciones = direcciones

	module.exports = { listar, contar, crear, obtener, actualizar, eliminar }
} else {
	async function listar(usuarioId) {
		return prisma.direccion.findMany({
			where: { usuarioId },
			orderBy: { id: 'desc' }
		})
	}

	async function contar(usuarioId) {
		return prisma.direccion.count({ where: { usuarioId } })
	}

	async function crear(usuarioId, { alias, calle, referencia, zona }) {
		const count = await contar(usuarioId)
		if (count >= 3) {
			const err = new Error('Máximo 3 direcciones permitidas')
			err.code = 'DIR_LIMIT'
			throw err
		}

		return prisma.direccion.create({
			data: { usuarioId, alias, calle, referencia, zona }
		})
	}

	async function obtener(id, usuarioId) {
		return prisma.direccion.findFirst({
			where: { id, usuarioId }
		})
	}

	async function actualizar(id, usuarioId, data) {
		const dir = await obtener(id, usuarioId)
		if (!dir) return null

		return prisma.direccion.update({
			where: { id },
			data: { ...data, updatedAt: new Date() }
		})
	}

	async function eliminar(id, usuarioId) {
		const dir = await obtener(id, usuarioId)
		if (!dir) return false

		await prisma.direccion.delete({ where: { id } })
		return true
	}

	module.exports = { listar, contar, crear, obtener, actualizar, eliminar }
}
