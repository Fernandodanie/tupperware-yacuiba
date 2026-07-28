const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('prisma/dev.db');

db.all('SELECT id,nombre,precio,stock,estado,categoriaId,creadoPor FROM Producto', (err, rows) => {
  if (err) { console.error('ERR', err.message); db.close(); return }
  console.log('rows', rows.length)
  console.log(rows)
  db.close()
})
