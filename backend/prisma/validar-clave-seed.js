// Rechazar contraseñas del ejemplo y valores débiles antes de insertar registros.
function validarClaveSeed(clave) {
  if (typeof clave !== 'string' || clave.length < 12 ||
      /^(?:CAMBIAR_|CHANGE_|EXAMPLE_|EJEMPLO_|PASSWORD_)/i.test(clave)) {
    throw new Error('SEED_ADMIN_PASSWORD debe tener al menos 12 caracteres y no ser un marcador de ejemplo')
  }
}

module.exports = { validarClaveSeed }
