const PDFDocument = require('pdfkit')
const ExcelJS = require('exceljs')

function formatMoney(value) {
  return new Intl.NumberFormat('es-BO', { style: 'currency', currency: 'BOB', minimumFractionDigits: 2 }).format(Number(value || 0))
}

function escapeFilename(value) {
  return String(value || 'reporte-ventas').replace(/[^a-zA-Z0-9._-]+/g, '-').replace(/-+/g, '-')
}

function buildPdfBuffer(data) {
  return new Promise((resolve, reject) => {
    const chunks = []
    const doc = new PDFDocument({ size: 'A4', margin: 36 })

    doc.on('data', (chunk) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    doc.fontSize(20).text('Reporte de ventas · TupperWare Yacuiba', { align: 'center' })
    doc.moveDown(0.5)
    doc.fontSize(11).fillColor('#4b5563').text(`Generado: ${new Date().toLocaleString('es-BO')}`)
    doc.moveDown(0.8)

    doc.fontSize(13).fillColor('#111827').text('Resumen')
    doc.moveDown(0.3)
    doc.fontSize(11).text(`Ventas totales: ${formatMoney(data.ventasTotales)}`)
    doc.text(`Cantidad de pedidos: ${data.cantidadPedidos}`)
    doc.text(`Ticket promedio: ${formatMoney(data.ticketPromedio)}`)
    doc.moveDown(0.8)

    doc.fontSize(13).text('Top productos')
    doc.moveDown(0.3)
    if (data.topProductos && data.topProductos.length) {
      data.topProductos.forEach((item, index) => {
        doc.fontSize(10).text(`${index + 1}. ${item.nombre} — ${item.unidades} unidades`)
      })
    } else {
      doc.fontSize(10).text('Sin productos vendidos en el período.')
    }
    doc.moveDown(0.8)

    doc.fontSize(13).text('Detalle de pedidos entregados')
    doc.moveDown(0.3)
    if (data.detallePedidos && data.detallePedidos.length) {
      data.detallePedidos.forEach((pedido) => {
        const fecha = pedido.creadoEn ? new Date(pedido.creadoEn).toLocaleString('es-BO') : 'Sin fecha'
        doc.fontSize(10).text(`Pedido #${pedido.id} · ${pedido.cliente} · ${fecha} · ${formatMoney(pedido.total)}`)
        if (pedido.items && pedido.items.length) {
          pedido.items.forEach((item) => {
            doc.fontSize(9).text(`  - ${item.productoNombre || item.producto || 'Producto'} x${item.cantidad} · ${formatMoney(item.subtotal)}`)
          })
        }
        doc.moveDown(0.2)
      })
    } else {
      doc.fontSize(10).text('No hay pedidos entregados para este período.')
    }

    doc.end()
  })
}

async function buildExcelBuffer(data) {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = 'TupperWare Yacuiba'
  workbook.lastModifiedBy = 'TupperWare Yacuiba'
  workbook.created = new Date()
  workbook.modified = new Date()

  const worksheet = workbook.addWorksheet('Reporte de ventas')
  worksheet.columns = [
    { header: 'Reporte', key: 'campo', width: 28 },
    { header: 'Valor', key: 'valor', width: 32 }
  ]

  worksheet.addRow(['Ventas totales', formatMoney(data.ventasTotales)])
  worksheet.addRow(['Cantidad de pedidos', data.cantidadPedidos])
  worksheet.addRow(['Ticket promedio', formatMoney(data.ticketPromedio)])
  worksheet.addRow([])
  worksheet.addRow(['Top productos'])
  worksheet.addRow(['Producto', 'Unidades'])

  ;(data.topProductos || []).forEach((item) => {
    worksheet.addRow([item.nombre, item.unidades])
  })

  worksheet.addRow([])
  worksheet.addRow(['Detalle de pedidos entregados'])
  worksheet.addRow(['Pedido', 'Cliente', 'Fecha', 'Total', 'Items'])

  ;(data.detallePedidos || []).forEach((pedido) => {
    const resumenItems = (pedido.items || []).map((item) => `${item.productoNombre || item.producto || 'Producto'} x${item.cantidad}`).join(' | ')
    worksheet.addRow([pedido.id, pedido.cliente, pedido.creadoEn ? new Date(pedido.creadoEn).toLocaleString('es-BO') : 'Sin fecha', formatMoney(pedido.total), resumenItems])
  })

  worksheet.getRow(1).font = { bold: true, size: 14 }
  worksheet.getRow(4).font = { bold: true }
  worksheet.getRow(6).font = { bold: true }
  worksheet.getRow(8).font = { bold: true }

  const buffer = await workbook.xlsx.writeBuffer()
  return Buffer.from(buffer)
}

module.exports = {
  buildPdfBuffer,
  buildExcelBuffer,
  escapeFilename
}
