const sqlite3 = require('sqlite3').verbose()
const db = new sqlite3.Database('prisma/test.db')
db.all("SELECT name, type FROM sqlite_master WHERE type IN ('table','view')", (err, rows) => {
  if (err) {
    console.error(err)
    process.exit(1)
  }
  console.log('Tables/views in prisma/test.db:')
  console.log(rows)
  db.close()
})
