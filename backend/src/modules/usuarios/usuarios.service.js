const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const prisma = require('../../config/database')
const {
	generarCodigoRecuperacion,
	hashearCodigo
} = require('../../utils/recovery-codes')

if (process.env.NODE_ENV === 'test') {
	const { users, recoveryCodes, getNextId } = require('../auth/test-store')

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

	async function cambiarPassword(userId, { passwordActual, passwordNuevo }) {
		const user = users.get(userId)
		if (!user) {
			const err = new Error('Usuario no encontrado')
			err.status = 404
			throw err
		}

		const ok = await bcrypt.compare(passwordActual, user.password)
		if (!ok) {
			const err = new Error('La contraseña actual es incorrecta')
			err.status = 400
			throw err
		}

		if (passwordActual === passwordNuevo) {
			const err = new Error('La nueva contraseña debe ser diferente de la actual')
			err.status = 400
			throw err
		}

		user.password = await bcrypt.hash(passwordNuevo, 10)
		user.tokenVersion = (user.tokenVersion || 1) + 1
		user.passwordChangedAt = new Date()
		users.set(userId, user)

		const nuevoToken = jwt.sign(
			{
				id: user.id,
				nombre: user.nombre,
				rol: user.rol,
				tipo: user.rol === 'ADMIN' ? 'admin' : 'cliente',
				tokenVersion: user.tokenVersion
			},
			user.rol === 'ADMIN' ? process.env.JWT_SECRET : process.env.CLIENTE_JWT_SECRET,
			{ expiresIn: '7d', algorithm: 'HS256' }
		)

		return { nuevoToken }
	}

	async function getEstadoCodigoRecuperacion(userId) {
		const list = recoveryCodes.get(userId) || []
		const activo = list.find(c => !c.usado)
		return {
			tieneCodigoActivo: !!activo,
			creadoEn: activo ? activo.creadoEn : null
		}
	}

	async function generarNuevoCodigoRecuperacion(userId, passwordActual) {
		const user = users.get(userId)
		if (!user) {
			const err = new Error('Usuario no encontrado')
			err.status = 404
			throw err
		}

		const ok = await bcrypt.compare(passwordActual, user.password)
		if (!ok) {
			const err = new Error('La contraseña actual es incorrecta')
			err.status = 400
			throw err
		}

		const list = recoveryCodes.get(userId) || []
		for (const c of list) {
			c.usado = true
		}

		const rawCode = generarCodigoRecuperacion()
		const hashedCode = await hashearCodigo(rawCode)
		list.push({ id: getNextId(), usuarioId: userId, codigoHash: hashedCode, usado: false, creadoEn: new Date() })
		recoveryCodes.set(userId, list)

		return { codigoRecuperacion: rawCode }
	}

	async function buscarClienteParaAdmin({ telefono, id }) {
		const where = { rol: 'CLIENTE' }
		if (id) where.id = Number(id)
		else if (telefono) where.telefono = String(telefono).trim()
		else return null

		const target = await prisma.usuario.findFirst({
			where,
			select: {
				id: true,
				nombre: true,
				telefono: true,
				rol: true,
				creadoEn: true,
				_count: { select: { pedidos: true } },
				pedidos: {
					where: { estado: 'ENTREGADO' },
					orderBy: { creadoEn: 'desc' },
					take: 1,
					select: { creadoEn: true, total: true }
				}
			}
		})
		if (!target) return null
		return {
			id: target.id,
			nombre: target.nombre,
			telefono: target.telefono,
			rol: target.rol,
			creadoEn: target.creadoEn,
			pedidosCount: target._count?.pedidos || 0,
			ultimaCompra: target.pedidos?.[0]?.creadoEn || null,
			esDemo: String(target.telefono).startsWith('DEMO_')
		}
	}

	async function generarCodigoRecuperacionAsistido({ adminId, adminNombre, usuarioId, motivo }) {
		const targetUser = await prisma.usuario.findUnique({
			where: { id: Number(usuarioId) }
		})
		if (!targetUser || targetUser.rol !== 'CLIENTE') {
			const err = new Error('Cliente no encontrado')
			err.status = 404
			throw err
		}

		const rawCode = generarCodigoRecuperacion()
		const hashedCode = await hashearCodigo(rawCode)
		const ahora = new Date()
		const expiraEn = new Date(ahora.getTime() + 15 * 60 * 1000)

		await prisma.codigoRecuperacion.create({
			data: {
				usuarioId: targetUser.id,
				codigoHash: hashedCode,
				expiraEn,
				tipo: 'ADMIN_ASISTIDO'
			}
		})

		try {
			const { registrarAuditoria } = require('../auditoria/auditoria.service')
			await registrarAuditoria({
				accion: 'RECUPERACION_ASISTIDA_GENERADA',
				entidad: 'Usuario',
				detalle: `Código temporal asistido de 15 min generado para cliente ${targetUser.nombre} (${targetUser.telefono})`,
				usuarioId: adminId,
				usuarioNombre: adminNombre,
				metadata: {
					adminId,
					clienteId: targetUser.id,
					clienteTelefono: targetUser.telefono,
					expiraEnMinutos: 15,
					motivo: motivo || 'Verificación manual de identidad asistida'
				}
			})
		} catch (auditErr) {
			console.error('Error registrando auditoría:', auditErr)
		}

		return {
			codigo: rawCode,
			expiraEnMinutos: 15,
			expiraEn,
			usuario: {
				id: targetUser.id,
				nombre: targetUser.nombre,
				telefono: targetUser.telefono,
				esDemo: String(targetUser.telefono).startsWith('DEMO_')
			}
		}
	}

	module.exports = {
		getProfile,
		updateProfile,
		cambiarPassword,
		getEstadoCodigoRecuperacion,
		generarNuevoCodigoRecuperacion,
		buscarClienteParaAdmin,
		generarCodigoRecuperacionAsistido
	}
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

	async function cambiarPassword(userId, { passwordActual, passwordNuevo }) {
		const user = await prisma.usuario.findUnique({
			where: { id: userId }
		})

		if (!user) {
			const err = new Error('Usuario no encontrado')
			err.status = 404
			throw err
		}

		const ok = await bcrypt.compare(passwordActual, user.password)
		if (!ok) {
			const err = new Error('La contraseña actual es incorrecta')
			err.status = 400
			throw err
		}

		if (passwordActual === passwordNuevo) {
			const err = new Error('La nueva contraseña debe ser diferente de la actual')
			err.status = 400
			throw err
		}

		const hashed = await bcrypt.hash(passwordNuevo, 10)
		const updated = await prisma.usuario.update({
			where: { id: userId },
			data: {
				password: hashed,
				tokenVersion: { increment: 1 },
				passwordChangedAt: new Date()
			}
		})

		const nuevoToken = jwt.sign(
			{
				id: updated.id,
				nombre: updated.nombre,
				rol: updated.rol,
				tipo: updated.rol === 'ADMIN' ? 'admin' : 'cliente',
				tokenVersion: updated.tokenVersion
			},
			updated.rol === 'ADMIN' ? process.env.JWT_SECRET : process.env.CLIENTE_JWT_SECRET,
			{ expiresIn: '7d', algorithm: 'HS256' }
		)

		return { nuevoToken }
	}

	async function getEstadoCodigoRecuperacion(userId) {
		const activo = await prisma.codigoRecuperacion.findFirst({
			where: {
				usuarioId: userId,
				usado: false
			},
			orderBy: { creadoEn: 'desc' },
			select: { id: true, creadoEn: true }
		})

		return {
			tieneCodigoActivo: !!activo,
			creadoEn: activo ? activo.creadoEn : null
		}
	}

	async function generarNuevoCodigoRecuperacion(userId, passwordActual) {
		const user = await prisma.usuario.findUnique({
			where: { id: userId }
		})

		if (!user) {
			const err = new Error('Usuario no encontrado')
			err.status = 404
			throw err
		}

		const ok = await bcrypt.compare(passwordActual, user.password)
		if (!ok) {
			const err = new Error('La contraseña actual es incorrecta')
			err.status = 400
			throw err
		}

		const rawCode = generarCodigoRecuperacion()
		const hashedCode = await hashearCodigo(rawCode)

		await prisma.$transaction([
			prisma.codigoRecuperacion.updateMany({
				where: {
					usuarioId: userId,
					usado: false
				},
				data: {
					usado: true,
					usadoEn: new Date()
				}
			}),
			prisma.codigoRecuperacion.create({
				data: {
					usuarioId: userId,
					codigoHash: hashedCode
				}
			})
		])

		return { codigoRecuperacion: rawCode }
	}

	async function buscarClienteParaAdmin({ telefono, id }) {
		const where = { rol: 'CLIENTE' }
		if (id) where.id = Number(id)
		else if (telefono) where.telefono = String(telefono).trim()
		else return null

		const target = await prisma.usuario.findFirst({
			where,
			select: {
				id: true,
				nombre: true,
				telefono: true,
				rol: true,
				creadoEn: true,
				_count: { select: { pedidos: true } },
				pedidos: {
					where: { estado: 'ENTREGADO' },
					orderBy: { creadoEn: 'desc' },
					take: 1,
					select: { creadoEn: true, total: true }
				}
			}
		})
		if (!target) return null
		return {
			id: target.id,
			nombre: target.nombre,
			telefono: target.telefono,
			rol: target.rol,
			creadoEn: target.creadoEn,
			pedidosCount: target._count?.pedidos || 0,
			ultimaCompra: target.pedidos?.[0]?.creadoEn || null,
			esDemo: String(target.telefono).startsWith('DEMO_')
		}
	}

	async function generarCodigoRecuperacionAsistido({ adminId, adminNombre, usuarioId, motivo }) {
		const targetUser = await prisma.usuario.findUnique({
			where: { id: Number(usuarioId) }
		})
		if (!targetUser || targetUser.rol !== 'CLIENTE') {
			const err = new Error('Cliente no encontrado')
			err.status = 404
			throw err
		}

		const rawCode = generarCodigoRecuperacion()
		const hashedCode = await hashearCodigo(rawCode)
		const ahora = new Date()
		const expiraEn = new Date(ahora.getTime() + 15 * 60 * 1000)

		await prisma.codigoRecuperacion.create({
			data: {
				usuarioId: targetUser.id,
				codigoHash: hashedCode,
				expiraEn,
				tipo: 'ADMIN_ASISTIDO'
			}
		})

		try {
			const { registrarAuditoria } = require('../auditoria/auditoria.service')
			await registrarAuditoria({
				accion: 'RECUPERACION_ASISTIDA_GENERADA',
				entidad: 'Usuario',
				detalle: `Código temporal asistido de 15 min generado para cliente ${targetUser.nombre} (${targetUser.telefono})`,
				usuarioId: adminId,
				usuarioNombre: adminNombre,
				metadata: {
					adminId,
					clienteId: targetUser.id,
					clienteTelefono: targetUser.telefono,
					expiraEnMinutos: 15,
					motivo: motivo || 'Verificación manual de identidad asistida'
				}
			})
		} catch (auditErr) {
			console.error('Error registrando auditoría:', auditErr)
		}

		return {
			codigo: rawCode,
			expiraEnMinutos: 15,
			expiraEn,
			usuario: {
				id: targetUser.id,
				nombre: targetUser.nombre,
				telefono: targetUser.telefono,
				esDemo: String(targetUser.telefono).startsWith('DEMO_')
			}
		}
	}

	module.exports = {
		getProfile,
		updateProfile,
		cambiarPassword,
		getEstadoCodigoRecuperacion,
		generarNuevoCodigoRecuperacion,
		buscarClienteParaAdmin,
		generarCodigoRecuperacionAsistido
	}
}
