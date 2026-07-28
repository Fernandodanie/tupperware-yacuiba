const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('prisma/dev.db');

db.all('SELECT id,codigo,usosActuales FROM Cupon', (err, rows) => {
  if (err) {
    console.error('ERR', err.message)
  } else {
    console.log('rows', rows.length)
    console.log(rows)
  }
  db.close()
})
