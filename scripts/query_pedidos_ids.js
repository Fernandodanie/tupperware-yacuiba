const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('prisma/dev.db');
const ids = [3,7,11];
const placeholders = ids.map(_=>'?').join(',');
const q = `SELECT id, subtotal, descuentoAplicado, total FROM Pedido WHERE id IN (${placeholders}) ORDER BY id`;

db.all(q, ids, (err, rows) => {
  if (err) { console.error('Error:', err.message); db.close(); return }
  console.log('rows:', rows.length);
  rows.forEach(r => console.log(r));
  db.close();
});
