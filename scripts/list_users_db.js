const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('prisma/prisma/dev.db');

db.all('SELECT id,nombre,telefono,rol FROM Usuario ORDER BY id', (err, rows) => {
  if (err) { console.error('ERR', err.message); process.exit(1) }
  console.log(JSON.stringify(rows, null, 2));
  db.close();
});
