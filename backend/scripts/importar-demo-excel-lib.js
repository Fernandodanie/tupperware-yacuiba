'use strict'
/* Importación deliberadamente separada del catálogo: solo para una base de demostración. */
const crypto = require('node:crypto')

function assert(ok, mensaje) { if (!ok) throw new Error(mensaje) }
function fecha(v) { const d = new Date(`${v}T12:00:00.000Z`); assert(/^\d{4}-\d\d-\d\d$/.test(v) && !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v, 'Fecha de demostración inválida'); return d }
function verificarBaseDemo(url, env = process.env) {
  assert(env.NODE_ENV !== 'production', 'Prohibido importar demostración con NODE_ENV=production')
  assert(env.PERMITIR_DATOS_DEMO === 'SI' && env.CONFIRMAR_DATOS_DEMO === 'DATOS_FICTICIOS', 'Faltan las dos confirmaciones explícitas de datos de demostración')
  let nombre
  try { nombre = decodeURIComponent(new URL(url).pathname.replace(/^\//, '')) } catch { throw new Error('DATABASE_URL no es una URL PostgreSQL válida') }
  assert(/(?:_demo|_test)$/.test(nombre), 'La base de datos debe llamarse *_demo o *_test, nunca la base del negocio')
  return nombre
}
function validar(datos) {
  assert(datos && typeof datos.declaracion === 'string' && datos.declaracion.includes('DATOS FICTICIOS'), 'Falta declaración explícita de datos ficticios')
  assert(datos.moneda === 'BOB', 'La moneda de los importes debe ser BOB')
  for (const nombre of ['categorias','productos','clientes','direcciones','favoritos','cupones','pedidos','items']) assert(Array.isArray(datos[nombre]), `Falta ${nombre}`)
  const unicos = (arr, k, tipo) => {
    const map = new Map()
    for (const v of arr) { assert(Number.isInteger(v[k]) && v[k] > 0, `${tipo}: referencia inválida`); assert(!map.has(v[k]), `${tipo}: referencia duplicada`); map.set(v[k],v) }
    return map
  }
  const categorias = unicos(datos.categorias,'ref','Categoría')
  const productos = unicos(datos.productos,'ref','Producto')
  const clientes = unicos(datos.clientes,'ref','Cliente')
  const direcciones = unicos(datos.direcciones,'ref','Dirección')
  const pedidos = unicos(datos.pedidos,'ref','Pedido')
  unicos(datos.items,'ref','Ítem'); unicos(datos.cupones,'ref','Cupón')
  for (const p of productos.values()) assert(categorias.has(p.categoria_ref) && typeof p.nombre==='string' && p.nombre.length>2, 'Producto sin categoría/nombre')
  for (const c of clientes.values()) {
    assert(typeof c.nombre === 'string' && c.nombre.length >= 2 && /^DEMO_TW_\d{6}$/.test(c.telefono) && !('password' in c), 'Cliente no anonimizado o con contraseña')
    fecha(c.creadoEn)
  }
  for (const d of direcciones.values()) assert(clientes.has(d.usuario_ref) && d.calle==='Dirección ficticia', 'Dirección no anonimizada')
  for (const fav of datos.favoritos) assert(clientes.has(fav.usuario_ref) && productos.has(fav.producto_ref), 'Favorito sin cliente/producto')
  const suma = new Map()
  for (const item of datos.items) {
    assert(pedidos.has(item.pedido_ref) && productos.has(item.producto_ref), 'Ítem sin pedido/producto')
    assert(Number.isInteger(item.cantidad) && item.cantidad>0 && Number.isFinite(item.precioUnitario) && item.precioUnitario>=0, 'Cantidad o precio de ítem inválido')
    assert(Math.abs(item.subtotal - Math.round(item.cantidad*item.precioUnitario*100)/100) < .011, 'Subtotal de ítem inconsistente')
    suma.set(item.pedido_ref,(suma.get(item.pedido_ref)||0)+item.subtotal)
  }
  for (const p of pedidos.values()) {
    assert(clientes.has(p.usuario_ref) && ['ENTREGADO','CANCELADO','NUEVO'].includes(p.estado), 'Pedido sin cliente o estado no permitido')
    assert(Math.abs(p.total-(suma.get(p.ref)||0))<.015, 'Total de pedido inconsistente')
    fecha(p.creadoEn)
  }
  for (const cupon of datos.cupones) assert(/^DEMO_TW_CUPON_\d+$/.test(cupon.codigo) && cupon.porcentaje>0 && cupon.porcentaje<=100, 'Cupón no anonimizado')
  return Object.fromEntries(['categorias','productos','clientes','direcciones','favoritos','cupones','pedidos','items'].map(k=>[k,datos[k].length]))
}
async function importar(datos, {prisma, bcrypt, url = process.env.DATABASE_URL, env = process.env} = {}) {
  verificarBaseDemo(url,env)
  validar(datos)
  assert(prisma && bcrypt, 'Se requiere Prisma y bcrypt para ejecutar la importación')
  const mapaCategorias = new Map((await prisma.categoria.findMany()).map(c=>[c.nombre.toLowerCase(),c]))
  const mapaProductos = new Map()
  const todosProductos = await prisma.producto.findMany()
  for (const p of datos.productos) {
    let match = todosProductos.filter(x => x.nombre.toLowerCase().trim() === p.nombre.toLowerCase().trim())
    if (match.length !== 1) {
      match = todosProductos.filter(x => x.id === p.ref)
    }
    if (match.length !== 1) {
      const c = datos.categorias.find(x=>x.ref===p.categoria_ref)
      const cat = c ? mapaCategorias.get(c.nombre.toLowerCase()) : null
      if (cat) {
        match = todosProductos.filter(x=>x.categoriaId===cat.id && x.nombre.toLowerCase()===p.nombre.toLowerCase())
      }
    }
    assert(match.length===1, `No se encuentra un producto único del catálogo (referencia ${p.ref}: ${p.nombre})`)
    mapaProductos.set(p.ref,match[0].id)
  }
  const counts={clientesNuevos:0,direccionesNuevas:0,favoritosNuevos:0,cuponesNuevos:0,pedidosNuevos:0,itemsNuevos:0,existentes:0}
  const clientes=new Map()
  for (const c of datos.clientes) {
    let u=await prisma.usuario.findUnique({where:{telefono:c.telefono}})
    if (!u) {
      const secreto=crypto.randomBytes(48).toString('base64url') // nunca se guarda ni se imprime
      u=await prisma.usuario.create({data:{nombre:c.nombre,telefono:c.telefono,rol:'CLIENTE',password:await bcrypt.hash(secreto,10),creadoEn:fecha(c.creadoEn)}})
      counts.clientesNuevos++
    } else {
      assert(u.rol==='CLIENTE','Conflicto con una cuenta existente: detener importación')
      if (u.nombre !== c.nombre) {
        await prisma.usuario.update({where:{id:u.id}, data:{nombre:c.nombre}})
      }
      counts.existentes++
    }
    clientes.set(c.ref,u.id)
  }
  const dirs=new Map()
  for (const d of datos.direcciones) {
    const usuarioId=clientes.get(d.usuario_ref)
    let x=await prisma.direccion.findFirst({where:{usuarioId,alias:d.alias,calle:d.calle}})
    if (!x) { x=await prisma.direccion.create({data:{usuarioId,alias:d.alias,calle:d.calle,referencia:d.referencia,zona:d.zona}});counts.direccionesNuevas++ }
    dirs.set(d.usuario_ref,x.id)
  }
  for (const f of datos.favoritos) {
    const usuarioId=clientes.get(f.usuario_ref), productoId=mapaProductos.get(f.producto_ref)
    const x=await prisma.favorito.findUnique({where:{usuarioId_productoId:{usuarioId,productoId}}})
    if (!x){await prisma.favorito.create({data:{usuarioId,productoId}});counts.favoritosNuevos++}
  }
  for (const c of datos.cupones) {
    const x=await prisma.cupon.findUnique({where:{codigo:c.codigo}})
    if (!x) {await prisma.cupon.create({data:{codigo:c.codigo,descripcion:'Cupón ficticio; no usar comercialmente',porcentajeDescuento:c.porcentaje,activo:false,fechaVencimiento:c.fechaExpiracion?fecha(c.fechaExpiracion):null,usosMaximos:c.usosMaximos,usosActuales:0}});counts.cuponesNuevos++}
  }
  const mapClientes=new Map(datos.clientes.map(x=>[x.ref,x]))
  const grupos=new Map()
  for (const item of datos.items){const lista=grupos.get(item.pedido_ref)||[];lista.push(item);grupos.set(item.pedido_ref,lista)}
  for (const ped of datos.pedidos){
    const marca=`DEMO_EXCEL20261117_PEDIDO_${String(ped.ref).padStart(6,'0')}`
    const existente=await prisma.pedido.findFirst({where:{direccion:marca}})
    const c=mapClientes.get(ped.usuario_ref)
    if (existente){
      if (existente.nombreCliente !== c.nombre) {
        await prisma.pedido.update({where:{id:existente.id}, data:{nombreCliente:c.nombre}})
      }
      counts.existentes++;continue
    }
    const fechaPedido=fecha(ped.creadoEn)
    // Una transacción por pedido evita pedidos sin ítems ante fallos intermedios.
    await prisma.$transaction(async tx=>{
      const creado=await tx.pedido.create({data:{usuarioId:clientes.get(ped.usuario_ref),nombreCliente:c.nombre,telefono:c.telefono,direccion:marca,direccionId:dirs.get(ped.usuario_ref),subtotal:ped.total,total:ped.total,descuentoAplicado:0,estado:ped.estado,creadoEn:fechaPedido}})
      for(const it of (grupos.get(ped.ref)||[])){
        const prod=datos.productos.find(x=>x.ref===it.producto_ref)
        await tx.itemPedido.create({data:{pedidoId:creado.id,productoId:mapaProductos.get(it.producto_ref),productoNombre:prod.nombre,cantidad:it.cantidad,precioUnitario:it.precioUnitario,subtotal:it.subtotal}})
        counts.itemsNuevos++
      }
    })
    counts.pedidosNuevos++
  }
  return counts
}
module.exports={validar,verificarBaseDemo,importar}
