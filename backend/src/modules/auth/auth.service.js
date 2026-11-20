const HASH_FALSO = '$2b$10$abcdefghijklmnopqrstuu8GLuaU6axFMvg5gJzI8R1LM2laXOzue'
const bcrypt = require('bcryptjs')
const jwt = require('jsonwebtoken')
const prisma = require('../../config/database')
const {
  generarCodigoRecuperacion,
  normalizarCodigo,
  hashearCodigo,
  compararCodigo
} = require('../../utils/recovery-codes')

// In test environment use an in-memory store to avoid touching real DB
if (process.env.NODE_ENV === 'test') {
	const { users, recoveryCodes, getNextId } = require('./test-store')

	async function register({ nombre, telefono, password }) {
		if (Array.from(users.values()).some(u => u.telefono === telefono)) {
			const err = new Error('Teléfono ya registrado')
			err.code = 'TEL_DUP'
			throw err
		}
		const hashed = await bcrypt.hash(password, 10)
		const id = getNextId()
		const usuario = {
			id,
			nombre,
			telefono,
			password: hashed,
			rol: 'CLIENTE',
			tokenVersion: 1,
			creadoEn: new Date()
		}
		users.set(id, usuario)

		const rawCode = generarCodigoRecuperacion()
		const hashedCode = await hashearCodigo(rawCode)
		recoveryCodes.set(id, [{ id: getNextId(), usuarioId: id, codigoHash: hashedCode, usado: false, creadoEn: new Date() }])

		const token = jwt.sign(
			{ id: usuario.id, nombre: usuario.nombre, rol: usuario.rol, tipo: usuario.rol === 'ADMIN' ? 'admin' : 'cliente', tokenVersion: 1 },
			(usuario.rol === 'ADMIN' ? process.env.JWT_SECRET : process.env.CLIENTE_JWT_SECRET),
			{ expiresIn: '7d', algorithm: 'HS256' }
		)
		return { token, usuario: { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol }, codigoRecuperacion: rawCode }
	}

	async function login(telefono, password, rolEsperado) {
		const usuario = Array.from(users.values()).find(u => u.telefono === telefono)
		if (!usuario || !['ADMIN', 'CLIENTE'].includes(usuario.rol)) {
			await bcrypt.compare(String(password || ''), HASH_FALSO)
			return null
		}
		const ok = await bcrypt.compare(password, usuario.password)
		if (!ok || usuario.rol !== rolEsperado) return null
		const token = jwt.sign(
			{ id: usuario.id, nombre: usuario.nombre, rol: usuario.rol, tipo: usuario.rol === 'ADMIN' ? 'admin' : 'cliente', tokenVersion: usuario.tokenVersion || 1 },
			(usuario.rol === 'ADMIN' ? process.env.JWT_SECRET : process.env.CLIENTE_JWT_SECRET),
			{ expiresIn: '7d', algorithm: 'HS256' }
		)
		return { token, usuario: { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol } }
	}

	async function verificarCodigoRecuperacion(telefono, codigo) {
		const usuario = Array.from(users.values()).find(u => u.telefono === telefono)
		if (!usuario || usuario.rol !== 'CLIENTE') {
			await bcrypt.compare(String(codigo || ''), HASH_FALSO)
			return null
		}
		const codes = recoveryCodes.get(usuario.id) || []
		const ahora = new Date()
		const activeCode = codes.find(c => !c.usado && (!c.expiraEn || ahora <= new Date(c.expiraEn)))
		if (!activeCode) {
			await bcrypt.compare(String(codigo || ''), HASH_FALSO)
			return null
		}
		const coincide = await compararCodigo(codigo, activeCode.codigoHash)
		if (!coincide) return null

		activeCode.usado = true
		activeCode.usadoEn = ahora

		const tokenReset = jwt.sign(
			{ id: usuario.id, rol: 'CLIENTE', tipo: 'reset_password', v: usuario.tokenVersion || 1 },
			process.env.CLIENTE_JWT_SECRET,
			{ expiresIn: '10m', algorithm: 'HS256' }
		)
		return { tokenReset, expiraEnMinutos: 10 }
	}

	async function restablecerPasswordConToken(tokenReset, nuevoPassword) {
		const payload = jwt.verify(tokenReset, process.env.CLIENTE_JWT_SECRET, { algorithms: ['HS256'] })
		if (!payload || payload.tipo !== 'reset_password' || payload.rol !== 'CLIENTE') {
			throw new Error('Token de recuperación inválido')
		}
		const usuario = users.get(payload.id)
		if (!usuario || usuario.rol !== 'CLIENTE') {
			throw new Error('Usuario no encontrado')
		}
		if (payload.v !== undefined && payload.v !== (usuario.tokenVersion || 1)) {
			throw new Error('La autorización de restablecimiento ya fue utilizada o caducó')
		}
		usuario.password = await bcrypt.hash(nuevoPassword, 10)
		usuario.tokenVersion = (usuario.tokenVersion || 1) + 1
		usuario.passwordChangedAt = new Date()

		const nuevoCodigo = generarCodigoRecuperacion()
		const hashedCode = await hashearCodigo(nuevoCodigo)
		const list = recoveryCodes.get(usuario.id) || []
		list.push({ id: getNextId(), usuarioId: usuario.id, codigoHash: hashedCode, usado: false, creadoEn: new Date(), tipo: 'CLIENTE' })
		recoveryCodes.set(usuario.id, list)

		return { nuevoCodigoRecuperacion: nuevoCodigo }
	}

	module.exports = {
		register,
		login,
		verificarCodigoRecuperacion,
		restablecerPasswordConToken
	}
} else {
	async function register({ nombre, telefono, password }) {
		const exists = await prisma.usuario.findUnique({ where: { telefono } })
		if (exists) {
			const err = new Error('Teléfono ya registrado')
			err.code = 'TEL_DUP'
			throw err
		}

		const hashed = await bcrypt.hash(password, 10)
		const rawCode = generarCodigoRecuperacion()
		const hashedCode = await hashearCodigo(rawCode)

		const usuario = await prisma.usuario.create({
			data: {
				nombre,
				telefono,
				password: hashed,
				rol: 'CLIENTE',
				tokenVersion: 1,
				codigosRecuperacion: {
					create: {
						codigoHash: hashedCode
					}
				}
			}
		})

		const token = jwt.sign(
			{ id: usuario.id, nombre: usuario.nombre, rol: usuario.rol, tipo: usuario.rol === 'ADMIN' ? 'admin' : 'cliente', tokenVersion: 1 },
			(usuario.rol === 'ADMIN' ? process.env.JWT_SECRET : process.env.CLIENTE_JWT_SECRET),
			{ expiresIn: '7d', algorithm: 'HS256' }
		)

		return { token, usuario: { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol }, codigoRecuperacion: rawCode }
	}

	async function login(telefono, password, rolEsperado) {
		const usuario = await prisma.usuario.findUnique({ where: { telefono } })
		if (!usuario || !['ADMIN', 'CLIENTE'].includes(usuario.rol)) {
			await bcrypt.compare(String(password || ''), HASH_FALSO)
			return null
		}

		const ok = await bcrypt.compare(password, usuario.password)
		if (!ok || usuario.rol !== rolEsperado) return null

		const token = jwt.sign(
			{ id: usuario.id, nombre: usuario.nombre, rol: usuario.rol, tipo: usuario.rol === 'ADMIN' ? 'admin' : 'cliente', tokenVersion: usuario.tokenVersion || 1 },
			(usuario.rol === 'ADMIN' ? process.env.JWT_SECRET : process.env.CLIENTE_JWT_SECRET),
			{ expiresIn: '7d', algorithm: 'HS256' }
		)

		return { token, usuario: { id: usuario.id, nombre: usuario.nombre, rol: usuario.rol } }
	}

	async function verificarCodigoRecuperacion(telefono, codigo) {
		const usuario = await prisma.usuario.findUnique({
			where: { telefono },
			include: {
				codigosRecuperacion: {
					where: { usado: false },
					orderBy: { creadoEn: 'desc' }
				}
			}
		})

		if (!usuario || usuario.rol !== 'CLIENTE' || !usuario.codigosRecuperacion.length) {
			await bcrypt.compare(String(codigo || ''), HASH_FALSO)
			return null
		}

		let matchedCode = null
		const ahora = new Date()
		for (const rec of usuario.codigosRecuperacion) {
			// Si el código asistido tiene expiraEn y ya expiró, no es válido
			if (rec.expiraEn && ahora > new Date(rec.expiraEn)) {
				continue
			}
			const ok = await compararCodigo(codigo, rec.codigoHash)
			if (ok) {
				matchedCode = rec
				break
			}
		}

		if (!matchedCode) return null

		await prisma.codigoRecuperacion.update({
			where: { id: matchedCode.id },
			data: { usado: true, usadoEn: ahora }
		})

		const tokenReset = jwt.sign(
			{ id: usuario.id, rol: 'CLIENTE', tipo: 'reset_password', v: usuario.tokenVersion },
			process.env.CLIENTE_JWT_SECRET,
			{ expiresIn: '10m', algorithm: 'HS256' }
		)

		return { tokenReset, expiraEnMinutos: 10 }
	}

	async function restablecerPasswordConToken(tokenReset, nuevoPassword) {
		const payload = jwt.verify(tokenReset, process.env.CLIENTE_JWT_SECRET, { algorithms: ['HS256'] })
		if (!payload || payload.tipo !== 'reset_password' || payload.rol !== 'CLIENTE') {
			throw new Error('Token de recuperación inválido o expirado')
		}

		const usuario = await prisma.usuario.findUnique({ where: { id: payload.id } })
		if (!usuario || usuario.rol !== 'CLIENTE') {
			throw new Error('Usuario no encontrado')
		}

		// Validar que el token de restablecimiento no haya sido utilizado previamente (un solo uso estricto)
		if (payload.v !== undefined && payload.v !== usuario.tokenVersion) {
			throw new Error('La autorización de restablecimiento ya fue utilizada o caducó')
		}

		const hashed = await bcrypt.hash(nuevoPassword, 10)
		const nuevoCodigo = generarCodigoRecuperacion()
		const hashedCode = await hashearCodigo(nuevoCodigo)

		await prisma.$transaction([
			prisma.usuario.update({
				where: { id: usuario.id },
				data: {
					password: hashed,
					tokenVersion: { increment: 1 },
					passwordChangedAt: new Date()
				}
			}),
			prisma.codigoRecuperacion.create({
				data: {
					usuarioId: usuario.id,
					codigoHash: hashedCode,
					tipo: 'CLIENTE'
				}
			})
		])

		return { nuevoCodigoRecuperacion: nuevoCodigo }
	}

	module.exports = {
		register,
		login,
		verificarCodigoRecuperacion,
		restablecerPasswordConToken
	}
}
