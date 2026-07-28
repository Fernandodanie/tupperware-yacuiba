const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('prisma/dev.db');

db.run("UPDATE Producto SET estado='ACTIVO' WHERE id=1", function(err) {
  if (err) { console.error('Error:', err.message); db.close(); return }
  console.log('Updated rows:', this.changes);
  db.close();
});
