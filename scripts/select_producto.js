const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('prisma/dev.db');

db.all("SELECT id,nombre,estado,stock,precio,creadoPor FROM Producto", (err, rows) => {
  if (err) { console.error(err.message); db.close(); return }
  console.log('rows:', rows.length);
  rows.forEach(r => console.log(r));
  db.close();
});
