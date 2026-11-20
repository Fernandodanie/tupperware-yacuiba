const service = require('./auth.service')
const { setAuditContext } = require('../../middlewares/audit')
const { registrarFallo, reiniciarIntentos } = require('../../middlewares/login-rate-limit')
const {
  registrarFalloRecuperacion,
  reiniciarIntentosRecuperacion
} = require('../../middlewares/recuperacion-rate-limit')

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

// Nunca revelar si un teléfono pertenece al rol opuesto.
function ocultarTelefono(telefono) {
  const digits = String(telefono || '').replace(/\D/g, '')
  return digits.length < 3 ? '***' : '*'.repeat(Math.min(digits.length - 2, 15)) + digits.slice(-2)
}

function loginPara(rolEsperado, tipo) {
  return async (req, res) => {
    const { telefono, password } = req.body || {}
    const metadatos = { tipoSesion: tipo, telefonoEnmascarado: ocultarTelefono(telefono) }
    try {
      const result = await service.login(telefono, password, rolEsperado)
      if (!result) {
        registrarFallo(req)
        setAuditContext(req, {
          action: 'LOGIN_FALLIDO', entity: 'Usuario', detail: 'Credenciales incorrectas',
          metadata: metadatos
        })
        return res.status(401).json({ error: 'Credenciales inválidas' })
      }
      reiniciarIntentos(req)
      setAuditContext(req, {
        action: 'LOGIN_EXITOSO', entity: 'Usuario', detail: 'Inicio de sesión exitoso',
        usuarioId: result.usuario.id, usuarioNombre: result.usuario.nombre, metadata: metadatos
      })
      return res.json(result)
    } catch (err) {
      console.error('Error interno al iniciar sesión')
      return res.status(500).json({ error: 'Error interno del servidor' })
    }
  }
}

const loginAdmin = loginPara('ADMIN', 'admin')
const loginCliente = loginPara('CLIENTE', 'cliente')

function logout(req, res) {
	return res.json({ mensaje: 'Sesión cerrada' })
}

async function verificarRecuperacion(req, res) {
  const { telefono, codigoRecuperacion } = req.body || {}
  const metadatos = { telefonoEnmascarado: ocultarTelefono(telefono) }
  try {
    const result = await service.verificarCodigoRecuperacion(telefono, codigoRecuperacion)
    if (!result) {
      registrarFalloRecuperacion(req)
      setAuditContext(req, {
        action: 'RECUPERACION_FALLIDA',
        entity: 'Usuario',
        detail: 'Código de recuperación inválido o cuenta no encontrada',
        metadata: metadatos
      })
      return res.status(400).json({ error: 'Datos de recuperación incorrectos o código no válido' })
    }

    reiniciarIntentosRecuperacion(req)
    setAuditContext(req, {
      action: 'RECUPERACION_VERIFICADA',
      entity: 'Usuario',
      detail: 'Código de recuperación verificado con éxito',
      metadata: metadatos
    })
    return res.json(result)
  } catch (err) {
    console.error('Error en verificarRecuperacion:', err.message)
    return res.status(500).json({ error: 'Error interno del servidor' })
  }
}

async function restablecerPassword(req, res) {
  const { tokenReset, passwordNuevo } = req.body || {}
  try {
    const result = await service.restablecerPasswordConToken(tokenReset, passwordNuevo)
    setAuditContext(req, {
      action: 'PASSWORD_RESTABLECIDO',
      entity: 'Usuario',
      detail: 'Contraseña restablecida exitosamente mediante código de recuperación'
    })
    return res.json({
      ok: true,
      mensaje: 'Contraseña restablecida exitosamente. Inicia sesión con tu nueva contraseña.',
      nuevoCodigoRecuperacion: result.nuevoCodigoRecuperacion
    })
  } catch (err) {
    return res.status(400).json({ error: err.message || 'Error al restablecer la contraseña' })
  }
}

module.exports = {
  register,
  loginAdmin,
  loginCliente,
  logout,
  ocultarTelefono,
  verificarRecuperacion,
  restablecerPassword
}
