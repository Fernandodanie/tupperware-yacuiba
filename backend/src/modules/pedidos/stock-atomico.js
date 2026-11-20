/** Control de concurrencia: UPDATE ... WHERE stock >= cantidad. */
async function reservarUnidad(tx, productoId, cantidad) {
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > 10000) throw new Error('Cantidad inválida')
  const resultado = await tx.producto.updateMany({
    where: { id: productoId, estado: 'ACTIVO', stock: { gte: cantidad } },
    data: { stock: { decrement: cantidad } }
  })
  if (resultado.count !== 1) throw new Error(`Stock insuficiente o producto inactivo (${productoId})`)
}
async function devolverUnidad(tx, productoId, cantidad) {
  await tx.producto.update({ where: { id: productoId }, data: { stock: { increment: cantidad } } })
}
module.exports = { reservarUnidad, devolverUnidad }
