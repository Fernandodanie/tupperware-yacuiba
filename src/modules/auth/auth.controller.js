const service = require('./auth.service')
const { setAuditContext } = require('../../middlewares/audit')

async function register(req, res) {
	try {
		const { nombre, telefono, password } = req.body
		const result = await service.register({ nombre, telefono, password })
		if (!result) return res.status(500).json({ error: 'Error al crear usuario' })
		return res.json(result)
	} catch (err) {
		if (err.code === 'P2002' || err.code === 'TEL_DUP') {
			return res.status(400).json({ error: 'Teléfono ya registrado' })
		}
		console.error(err)
		return res.status(500).json({ error: 'Error interno del servidor' })
	}
}

async function login(req, res) {
	try {
		const { telefono, password } = req.body
		const result = await service.login(telefono, password)
		if (!result) {
			setAuditContext(req, { action: 'LOGIN_FALLIDO', entity: 'Usuario', detail: 'Credenciales incorrectas', metadata: { telefono } })
			return res.status(401).json({ error: 'Credenciales inválidas' })
		}
		setAuditContext(req, { action: 'LOGIN_EXITOSO', entity: 'Usuario', detail: 'Inicio de sesión exitoso', metadata: { telefono } })
		return res.json(result)
	} catch (err) {
		console.error(err)
		return res.status(500).json({ error: 'Error interno del servidor' })
	}
}

function logout(req, res) {
	return res.json({ mensaje: 'Sesión cerrada' })
}

module.exports = { register, login, logout }
