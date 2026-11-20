const service = require('./direcciones.service')

async function listar(req, res) {
	try {
		const userId = req.usuario.id
		const direcciones = await service.listar(userId)
		return res.status(200).json(direcciones)
	} catch (err) {
		console.error(err)
		return res.status(500).json({ error: 'Error al obtener direcciones' })
	}
}

async function crear(req, res) {
	try {
		const userId = req.usuario.id
		const { alias, calle, referencia, zona } = req.body
		const direccion = await service.crear(userId, { alias, calle, referencia, zona })
		return res.status(201).json(direccion)
	} catch (err) {
		if (err.code === 'DIR_LIMIT') {
			return res.status(400).json({ error: 'Máximo 3 direcciones permitidas' })
		}
		console.error(err)
		return res.status(500).json({ error: 'Error al crear dirección' })
	}
}

async function actualizar(req, res) {
	try {
		const userId = req.usuario.id
		const { id } = req.params
		const { alias, calle, referencia, zona } = req.body

		const direccion = await service.actualizar(parseInt(id), userId, {
			alias,
			calle,
			referencia,
			zona
		})

		if (!direccion) {
			return res.status(404).json({ error: 'Dirección no encontrada' })
		}

		return res.json(direccion)
	} catch (err) {
		console.error(err)
		return res.status(500).json({ error: 'Error al actualizar dirección' })
	}
}

async function eliminar(req, res) {
	try {
		const userId = req.usuario.id
		const { id } = req.params

		const deleted = await service.eliminar(parseInt(id), userId)
		if (!deleted) {
			return res.status(404).json({ error: 'Dirección no encontrada' })
		}

		return res.json({ ok: true })
	} catch (err) {
		console.error(err)
		return res.status(500).json({ error: 'Error al eliminar dirección' })
	}
}

module.exports = { listar, crear, actualizar, eliminar }
