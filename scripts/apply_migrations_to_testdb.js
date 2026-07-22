const fs = require('fs')
const path = require('path')
const sqlite3 = require('sqlite3').verbose()

const migrationsDir = path.join(__dirname, '..', 'prisma', 'migrations')
const testDb = path.join(__dirname, '..', 'prisma', 'test.db')

function collectSql() {
  const dirs = fs.readdirSync(migrationsDir).sort()
  const sqls = []
  for (const d of dirs) {
    const p = path.join(migrationsDir, d, 'migration.sql')
    if (fs.existsSync(p)) {
      sqls.push(fs.readFileSync(p, 'utf8'))
    }
  }
  return sqls.join('\n')
}

async function main() {
  if (!fs.existsSync(testDb)) {
    fs.writeFileSync(testDb, '')
  }
  const sql = collectSql()
  if (!sql) {
    console.log('No migration SQL found')
    return
  }
  const db = new sqlite3.Database(testDb)
  db.exec('PRAGMA foreign_keys = OFF;', err => {
    if (err) console.error(err)
  })
  db.exec(sql, function (err) {
    if (err) {
      console.error('Error applying migrations to test.db', err)
      process.exit(1)
    }
    console.log('Applied migrations to prisma/test.db')
    db.close()
  })
}

main()
