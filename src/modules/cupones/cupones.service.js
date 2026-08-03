const prisma = require('../../config/database')

function normalizeCode(codigo) {
  return String(codigo || '').trim().toUpperCase()
}

function parsePercent(value, fieldName) {
  const parsed = Number.parseFloat(value)
  if (Number.isNaN(parsed) || parsed < 1 || parsed > 100) {
    throw new Error(`${fieldName} debe estar entre 1 y 100`)
  }
  return parsed
}

function parsePositiveInt(value, fieldName) {
  const parsed = Number.parseInt(String(value), 10)
  if (!Number.isInteger(parsed) || parsed <= 0) {
    throw new Error(`${fieldName} inválido`)
  }
  return parsed
}

function isExpired(fechaVencimiento) {
  if (!fechaVencimiento) return false
  return new Date(fechaVencimiento).getTime() < Date.now()
}

if (process.env.NODE_ENV === 'test') {
  const cupones = new Map()
  let nextCuponId = 1

  function formatCupon(cupon) {
    return {
      id: cupon.id,
      codigo: cupon.codigo,
      descripcion: cupon.descripcion,
      porcentajeDescuento: cupon.porcentajeDescuento,
      activo: cupon.activo,
      fechaVencimiento: cupon.fechaVencimiento,
      usosMaximos: cupon.usosMaximos,
      usosActuales: cupon.usosActuales,
      creadoEn: cupon.creadoEn || new Date(),
      actualizadoEn: cupon.actualizadoEn || new Date()
    }
  }

  async function listar() {
    return Array.from(cupones.values())
      .sort((a, b) => b.id - a.id)
      .map(formatCupon)
  }

  async function crear(data) {
    const codigo = normalizeCode(data.codigo)
    if (!codigo) {
      throw new Error('Código requerido')
    }

    if (Array.from(cupones.values()).some(c => c.codigo === codigo)) {
      const error = new Error('Ya existe un cupón con ese código')
      error.code = 'DUPLICATE'
      throw error
    }

    const porcentajeDescuento = parsePercent(data.porcentajeDescuento, 'Porcentaje de descuento')

    const cupon = {
      id: nextCuponId++,
      codigo,
      descripcion: data.descripcion || '',
      porcentajeDescuento,
      activo: data.activo !== false,
      fechaVencimiento: data.fechaVencimiento ? new Date(data.fechaVencimiento) : null,
      usosMaximos: data.usosMaximos != null ? parsePositiveInt(data.usosMaximos, 'Límite de usos') : null,
      usosActuales: 0,
      creadoEn: new Date(),
      actualizadoEn: new Date()
    }

    cupones.set(cupon.id, cupon)
    return formatCupon(cupon)
  }

  async function editar(id, data) {
    const idNum = parseInt(id, 10)
    const cupon = Array.from(cupones.values()).find(item => item.id === idNum)
    if (!cupon) {
      throw new Error('Cupón no encontrado')
    }

    const codigo = data.codigo !== undefined ? normalizeCode(data.codigo) : cupon.codigo
    if (!codigo) {
      throw new Error('Código requerido')
    }

    if (codigo !== cupon.codigo && Array.from(cupones.values()).some(item => item.id !== idNum && item.codigo === codigo)) {
      const error = new Error('Ya existe un cupón con ese código')
      error.code = 'DUPLICATE'
      throw error
    }

    const porcentajeDescuento = data.porcentajeDescuento !== undefined
      ? parsePercent(data.porcentajeDescuento, 'Porcentaje de descuento')
      : cupon.porcentajeDescuento

    const actualizado = {
      ...cupon,
      codigo,
      descripcion: data.descripcion !== undefined ? data.descripcion || '' : cupon.descripcion,
      porcentajeDescuento,
      activo: data.activo !== undefined ? data.activo !== false : cupon.activo,
      fechaVencimiento: data.fechaVencimiento !== undefined
        ? data.fechaVencimiento ? new Date(data.fechaVencimiento) : null
        : cupon.fechaVencimiento,
      usosMaximos: data.usosMaximos !== undefined
        ? data.usosMaximos != null ? parsePositiveInt(data.usosMaximos, 'Límite de usos') : null
        : cupon.usosMaximos,
      actualizadoEn: new Date()
    }

    cupones.set(idNum, actualizado)
    return formatCupon(actualizado)
  }

  async function eliminar(id) {
    const idNum = parseInt(id, 10)
    const cupon = Array.from(cupones.values()).find(item => item.id === idNum)
    if (!cupon) {
      throw new Error('Cupón no encontrado')
    }

    const eliminado = { ...cupon, activo: false, actualizadoEn: new Date() }
    cupones.set(idNum, eliminado)
    return formatCupon(eliminado)
  }

  async function validar(codigo) {
    const codigoNormalizado = normalizeCode(codigo)
    const cupon = Array.from(cupones.values()).find(item => item.codigo === codigoNormalizado)
    if (!cupon) {
      throw new Error('Cupón no encontrado')
    }

    if (!cupon.activo) {
      throw new Error('Cupón inactivo')
    }

    if (isExpired(cupon.fechaVencimiento)) {
      throw new Error('Cupón vencido')
    }

    if (cupon.usosMaximos !== null && cupon.usosActuales >= cupon.usosMaximos) {
      throw new Error('Cupón agotado')
    }

    return formatCupon(cupon)
  }

  async function consumir(codigo) {
    const cupon = await validar(codigo)
    const entry = Array.from(cupones.values()).find(item => item.id === cupon.id)
    if (!entry) {
      throw new Error('Cupón no encontrado')
    }
    entry.usosActuales += 1
    entry.actualizadoEn = new Date()
    return formatCupon(entry)
  }

  module.exports = { listar, crear, validar, consumir, editar, eliminar }
} else {
  async function listar() {
    return prisma.cupon.findMany({
      orderBy: { creadoEn: 'desc' }
    })
  }

  async function crear(data) {
    const codigo = normalizeCode(data.codigo)
    if (!codigo) {
      throw new Error('Código requerido')
    }

    const existente = await prisma.cupon.findUnique({ where: { codigo } })
    if (existente) {
      const error = new Error('Ya existe un cupón con ese código')
      error.code = 'DUPLICATE'
      throw error
    }

    const porcentajeDescuento = parsePercent(data.porcentajeDescuento, 'Porcentaje de descuento')

    return prisma.cupon.create({
      data: {
        codigo,
        descripcion: data.descripcion || '',
        porcentajeDescuento,
        activo: data.activo !== false,
        fechaVencimiento: data.fechaVencimiento ? new Date(data.fechaVencimiento) : null,
        usosMaximos: data.usosMaximos != null ? parsePositiveInt(data.usosMaximos, 'Límite de usos') : null
      }
    })
  }

  async function editar(id, data) {
    const idNum = parseInt(id, 10)
    const codigo = data.codigo !== undefined ? normalizeCode(data.codigo) : undefined
    if (codigo !== undefined && !codigo) {
      throw new Error('Código requerido')
    }

    if (codigo) {
      const existente = await prisma.cupon.findFirst({ where: { codigo, id: { not: idNum } } })
      if (existente) {
        const error = new Error('Ya existe un cupón con ese código')
        error.code = 'DUPLICATE'
        throw error
      }
    }

    const updateData = {}
    if (codigo !== undefined) updateData.codigo = codigo
    if (data.descripcion !== undefined) updateData.descripcion = data.descripcion || ''
    if (data.porcentajeDescuento !== undefined) updateData.porcentajeDescuento = parsePercent(data.porcentajeDescuento, 'Porcentaje de descuento')
    if (data.activo !== undefined) updateData.activo = data.activo !== false
    if (data.fechaVencimiento !== undefined) updateData.fechaVencimiento = data.fechaVencimiento ? new Date(data.fechaVencimiento) : null
    if (data.usosMaximos !== undefined) updateData.usosMaximos = data.usosMaximos != null ? parsePositiveInt(data.usosMaximos, 'Límite de usos') : null

    return prisma.cupon.update({ where: { id: idNum }, data: updateData })
  }

  async function eliminar(id) {
    const idNum = parseInt(id, 10)
    const cupon = await prisma.cupon.findUnique({ where: { id: idNum } })
    if (!cupon) {
      throw new Error('Cupón no encontrado')
    }

    return prisma.cupon.update({ where: { id: idNum }, data: { activo: false } })
  }

  async function validar(codigo) {
    const codigoNormalizado = normalizeCode(codigo)
    const cupon = await prisma.cupon.findUnique({ where: { codigo: codigoNormalizado } })
    if (!cupon) {
      throw new Error('Cupón no encontrado')
    }

    if (!cupon.activo) {
      throw new Error('Cupón inactivo')
    }

    if (isExpired(cupon.fechaVencimiento)) {
      throw new Error('Cupón vencido')
    }

    if (cupon.usosMaximos != null && cupon.usosActuales >= cupon.usosMaximos) {
      throw new Error('Cupón agotado')
    }

    return cupon
  }

  async function consumir(codigo) {
    const cupon = await validar(codigo)
    return prisma.cupon.update({
      where: { id: cupon.id },
      data: { usosActuales: cupon.usosActuales + 1 }
    })
  }

  module.exports = { listar, crear, validar, consumir, editar, eliminar }
}
