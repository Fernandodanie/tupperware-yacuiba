const service = require('./usuarios.service')

async function listAdminUsers(req, res) {
	try {
		const { q } = req.query
		const usuarios = await service.listAdminUsers(q)
		return res.json({ usuarios })
	} catch (err) {
		console.error(err)
		return res.status(500).json({ error: 'Error interno del servidor' })
	}
}

async function getUserOrders(req, res) {
	try {
		const { id } = req.params
		const data = await service.getUserOrders(Number(id))
		if (!data) {
			return res.status(404).json({ error: 'Usuario no encontrado' })
		}
		return res.json(data)
	} catch (err) {
		console.error(err)
		return res.status(500).json({ error: 'Error interno del servidor' })
	}
}

async function getMe(req, res) {
	try {
		const usuario = await service.getProfile(req.usuario.id)
		if (!usuario) {
			return res.status(404).json({ error: 'Usuario no encontrado' })
		}
		return res.json(usuario)
	} catch (err) {
		console.error(err)
		return res.status(500).json({ error: 'Error interno del servidor' })
	}
}

async function updateMe(req, res) {
	try {
		const { nombre, telefono } = req.body

		if (!nombre && !telefono) {
			return res.status(400).json({ error: 'Debe proporcionar al menos un campo (nombre o teléfono)' })
		}

		const usuario = await service.updateProfile(req.usuario.id, { nombre, telefono })
		if (!usuario) {
			return res.status(404).json({ error: 'Usuario no encontrado' })
		}
		return res.json(usuario)
	} catch (err) {
		if (err.code === 'TEL_IN_USE') {
			return res.status(400).json({ error: 'Teléfono ya está en uso' })
		}
		if (err.code === 'P2002') {
			return res.status(400).json({ error: 'Teléfono ya está en uso' })
		}
		console.error(err)
		return res.status(500).json({ error: 'Error interno del servidor' })
	}
}

module.exports = { listAdminUsers, getUserOrders, getMe, updateMe }
