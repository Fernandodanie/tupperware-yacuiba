const sqlite3 = require('sqlite3').verbose();
const path = require('path');
const file = process.argv[2];
if (!file) { console.error('Usage: node inspect_file_path.js <path>'); process.exit(1) }
const dbPath = path.resolve(file);
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY, (err) => { if (err) return console.error('Error opening DB:', err.message); console.log('Opened DB:', dbPath); });

function listTables() {
  db.all("SELECT name FROM sqlite_master WHERE type='table'", (err, rows) => {
    if (err) return console.error('Error listing tables:', err.message);
    console.log('Tables:', rows.map(r => r.name).join(', '));
    inspectCupon();
  });
}

function inspectCupon() {
  db.all("PRAGMA table_info('Cupon')", (err, cols) => {
    if (err) { console.error('Error reading table info:', err.message); db.close(); return }
    console.log('Cupon columns:', cols.map(c => c.name).join(', '))
    const columnNames = cols.map(c => c.name)
    if (!columnNames.length) { db.close(); return }
    const q = `SELECT ${columnNames.join(', ')} FROM Cupon ORDER BY id`;
    db.all(q, (err2, rows) => {
      if (err2) { console.error('Error querying Cupon:', err2.message); db.close(); return }
      console.log('Cupon rows count:', rows.length)
      rows.forEach(r => console.log(r))
      db.close()
    })
  })
}

listTables();
