const sqlite3 = require('sqlite3');
const db = new sqlite3.Database('prisma/new_clean_after_fix2.db');
db.all("SELECT name FROM sqlite_master WHERE type='table';", (err, rows) => {
  if (err) {
    console.error(err);
    process.exit(1);
  }
  console.log(rows.map((r) => r.name).join('\n'));
  db.close();
});
