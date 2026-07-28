const sqlite3 = require('sqlite3').verbose();
const db = new sqlite3.Database('prisma/dev.db');

db.all("SELECT id, checksum, finished_at, migration_name FROM _prisma_migrations ORDER BY finished_at", (err, rows) => {
  if (err) { console.error(err.message); db.close(); return }
  console.log('migrations count:', rows.length);
  rows.forEach(r => console.log(r));
  db.close();
});
