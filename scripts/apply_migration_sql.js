const fs = require('fs');
const sqlite3 = require('sqlite3').verbose();
const path = require('path');

const sqlFile = process.argv[2];
if (!sqlFile) { console.error('Usage: node apply_migration_sql.js <sqlFile>'); process.exit(1) }

const sql = fs.readFileSync(sqlFile, 'utf8');
const dbPath = path.join(__dirname, '..', 'prisma', 'dev.db');
const db = new sqlite3.Database(dbPath);

db.exec('PRAGMA foreign_keys=OFF;', err => {
  if (err) { console.error(err); db.close(); process.exit(1) }
  db.exec(sql, (err2) => {
    if (err2) { console.error('Error executing migration SQL:', err2.message); db.close(); process.exit(1) }
    db.exec('PRAGMA foreign_keys=ON;', (e) => {
      if (e) console.error('Error re-enabling foreign keys:', e.message);
      console.log('Migration SQL applied successfully');
      db.close();
    })
  })
});
