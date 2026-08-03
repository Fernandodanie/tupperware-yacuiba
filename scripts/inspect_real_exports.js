const fs = require('fs')
const path = require('path')
const zlib = require('zlib')
const ExcelJS = require('exceljs')

async function inspectExcel(filePath) {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.readFile(filePath)
  const worksheet = workbook.getWorksheet('Reporte de ventas')
  if (!worksheet) {
    console.log('No worksheet found')
    return
  }

  const values = []
  worksheet.eachRow({ includeEmpty: true }, (row, rowNumber) => {
    values.push({ rowNumber, values: row.values.slice(1) })
  })

  console.log('=== EXCEL DETAIL ROWS ===')
  values.filter((entry) => entry.rowNumber >= 9).forEach((entry) => {
    console.log(JSON.stringify(entry))
  })
}

function inspectPdf(filePath) {
  const pdfBuffer = fs.readFileSync(filePath)
  const pdfText = pdfBuffer.toString('latin1')
  const streamMatches = [...pdfText.matchAll(/stream\r?\n([\s\S]*?)\r?\nendstream/g)]
  const extracted = []

  for (const match of streamMatches) {
    try {
      const inflated = zlib.inflateSync(Buffer.from(match[1], 'binary')).toString('latin1')
      const literals = [...inflated.matchAll(/\((?:\\.|[^()\\])*\)/g)]
      for (const literal of literals) {
        let text = literal[0].slice(1, -1)
        text = text.replace(/\\\(/g, '(').replace(/\\\)/g, ')').replace(/\\n/g, '\n').replace(/\\r/g, '\r').replace(/\\t/g, '\t').replace(/\\\\/g, '\\')
        if (text.includes('Pedido') || text.includes('Reporte') || text.includes('Ventas') || text.includes('Cliente') || text.includes('Bs') || text.includes('Top') || text.includes('Resumen') || text.includes('Detalle')) {
          extracted.push(text)
        }
      }
    } catch (error) {
      // ignore compressed streams that cannot be decompressed
    }
  }

  console.log('=== PDF TEXT ===')
  console.log(extracted.join('\n'))
}

async function main() {
  const pdfPath = path.join(__dirname, '..', 'exports', 'verify-real-export.pdf')
  const excelPath = path.join(__dirname, '..', 'exports', 'verify-real-export.xlsx')

  console.log('PDF exists:', fs.existsSync(pdfPath), 'Excel exists:', fs.existsSync(excelPath))
  await inspectExcel(excelPath)
  inspectPdf(pdfPath)
}

main().catch((error) => {
  console.error(error)
  process.exit(1)
})
