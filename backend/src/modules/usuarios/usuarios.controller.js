const service = require('./usuarios.service')
const { setAuditContext } = require('../../middlewares/audit')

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

async function cambiarPassword(req, res) {
	try {
		const { passwordActual, passwordNuevo } = req.body || {}
		const result = await service.cambiarPassword(req.usuario.id, { passwordActual, passwordNuevo })
		setAuditContext(req, {
			action: 'CAMBIO_PASSWORD',
			entity: 'Usuario',
			detail: 'Contraseña actualizada por el usuario autenticado',
			usuarioId: req.usuario.id
		})
		return res.json({
			ok: true,
			mensaje: 'Contraseña actualizada exitosamente',
			token: result.nuevoToken
		})
	} catch (err) {
		const status = err.status || 500
		return res.status(status).json({ error: err.message || 'Error al cambiar contraseña' })
	}
}

async function getCodigoRecuperacion(req, res) {
	try {
		const result = await service.getEstadoCodigoRecuperacion(req.usuario.id)
		return res.json(result)
	} catch (err) {
		console.error('Error al obtener estado de código de recuperación:', err.message)
		return res.status(500).json({ error: 'Error al consultar código de recuperación' })
	}
}

async function generarCodigoRecuperacion(req, res) {
	try {
		const { passwordActual } = req.body || {}
		if (!passwordActual) {
			return res.status(400).json({ error: 'Ingresa tu contraseña actual para generar un nuevo código' })
		}
		const result = await service.generarNuevoCodigoRecuperacion(req.usuario.id, passwordActual)
		setAuditContext(req, {
			action: 'GENERAR_CODIGO_RECUPERACION',
			entity: 'Usuario',
			detail: 'Nuevo código personal de recuperación generado',
			usuarioId: req.usuario.id
		})
		return res.json({
			ok: true,
			mensaje: 'Nuevo código de recuperación generado. Guárdalo en un lugar seguro.',
			codigoRecuperacion: result.codigoRecuperacion
		})
	} catch (err) {
		const status = err.status || 500
		return res.status(status).json({ error: err.message || 'Error al generar código' })
	}
}

async function buscarClienteAdmin(req, res) {
	try {
		const { telefono, id } = req.query || {}
		if (!telefono && !id) {
			return res.status(400).json({ error: 'Proporciona un número de teléfono o ID de cliente' })
		}
		const cliente = await service.buscarClienteParaAdmin({ telefono, id })
		if (!cliente) {
			return res.status(404).json({ error: 'Cliente no encontrado con ese número de teléfono' })
		}
		return res.json({ cliente })
	} catch (err) {
		console.error('Error buscarClienteAdmin:', err)
		return res.status(500).json({ error: 'Error al buscar cliente' })
	}
}

async function generarRecuperacionAsistida(req, res) {
	try {
		const { usuarioId, motivo } = req.body || {}
		if (!usuarioId) {
			return res.status(400).json({ error: 'ID de cliente requerido' })
		}
		const result = await service.generarCodigoRecuperacionAsistido({
			adminId: req.usuario.id,
			adminNombre: req.usuario.nombre || 'Administrador',
			usuarioId,
			motivo
		})
		return res.json({
			ok: true,
			mensaje: 'Código temporal asistido emitido exitosamente. Válido por 15 minutos.',
			codigo: result.codigo,
			expiraEnMinutos: result.expiraEnMinutos,
			expiraEn: result.expiraEn,
			usuario: result.usuario
		})
	} catch (err) {
		const status = err.status || 500
		return res.status(status).json({ error: err.message || 'Error al generar código asistido' })
	}
}

module.exports = {
	getMe,
	updateMe,
	cambiarPassword,
	getCodigoRecuperacion,
	generarCodigoRecuperacion,
	buscarClienteAdmin,
	generarRecuperacionAsistida
}
