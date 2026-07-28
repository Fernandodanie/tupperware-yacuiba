const sqlite3 = require('sqlite3').verbose();
const dbPath = 'prisma/prisma/dev.db';
const db = new sqlite3.Database(dbPath);

console.log('Opening DB:', dbPath);

db.serialize(() => {
  db.run("PRAGMA foreign_keys = ON");

  db.get("SELECT id FROM Pedido WHERE id = 1", (err, row) => {
    if (err) console.error('Error checking pedido', err.message);
    else if (row) {
      db.run("DELETE FROM ItemPedido WHERE pedidoId = ?", [1], function(e){ if (e) console.error('Error deleting items', e.message); else console.log('Deleted ItemPedido rows for pedido 1')});
      db.run("DELETE FROM Pedido WHERE id = ?", [1], function(e){ if (e) console.error('Error deleting pedido', e.message); else console.log('Deleted Pedido id=1')});
    } else {
      console.log('No Pedido id=1 found')
    }
  });

  db.get("SELECT id FROM Producto WHERE nombre = ? LIMIT 1", ['Producto Cupón Test'], (err, row) => {
    if (err) console.error('Error checking producto', err.message);
    else if (row) {
      db.run("DELETE FROM Producto WHERE id = ?", [row.id], function(e){ if (e) console.error('Error deleting producto', e.message); else console.log('Deleted Producto', row.id) });
    } else {
      console.log('No Producto Cupón Test found')
    }
  });

  db.get("SELECT id FROM Cupon WHERE codigo = ? LIMIT 1", ['TEST20'], (err, row) => {
    if (err) console.error('Error checking cupon', err.message);
    else if (row) {
      db.run("DELETE FROM Cupon WHERE id = ?", [row.id], function(e){ if (e) console.error('Error deleting cupon', e.message); else console.log('Deleted Cupon TEST20') });
    } else {
      console.log('No Cupon TEST20 found')
    }
  });

  // small delay to allow async runs to finish
  setTimeout(()=>{ db.close(); console.log('DB closed') }, 500);
});
