const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const dbPath = path.join(__dirname, '..', 'backups', 'db', 'dev.db.bak');

const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => {
  if (err) return console.error('Error opening DB:', err.message);
  console.log('Opened DB:', dbPath);
});

function listTables() {
  db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, rows) => {
    if (err) return console.error('Error listing tables:', err.message);
    console.log('Tables:', rows.map(r => r.name).join(', '));
    inspectPedido();
  });
}

function inspectPedido() {
  db.all("PRAGMA table_info('Pedido')", (err, cols) => {
    if (err) { console.error('Error reading table info:', err.message); db.close(); return }
    console.log('Pedido columns:', cols.map(c => c.name).join(', '))
    const columnNames = cols.map(c => c.name)
    const q = `SELECT ${columnNames.join(', ')} FROM Pedido ORDER BY id`;
    db.all(q, (err2, rows) => {
      if (err2) { console.error('Error querying Pedido:', err2.message); db.close(); return }
      console.log('Pedido rows count:', rows.length)
      rows.forEach(r => console.log(r))
      db.close()
    })
  })
}

listTables();
