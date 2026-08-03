const fs = require('fs')
const path = require('path')
const sqlite3 = require('sqlite3').verbose()

const migrationsDir = path.join(__dirname, '..', 'prisma', 'migrations')
const testDbs = [
  path.join(__dirname, '..', 'prisma', 'test.db'),
  path.join(__dirname, '..', 'test.db')
]

function collectSql() {
  const dirs = fs.readdirSync(migrationsDir).sort()
  const sqls = []
  for (const d of dirs) {
    const p = path.join(migrationsDir, d, 'migration.sql')
    if (!fs.existsSync(p)) continue

    const sql = fs.readFileSync(p, 'utf8')
    const normalized = sql.replace(/-- DropTable[\s\S]*?DROP TABLE "Faq";[\s\S]*?-- CreateTable[\s\S]*?CREATE TABLE "Pregunta"/m, '-- CreateTable\nCREATE TABLE "Pregunta"')
    if (normalized.includes('CREATE TABLE "Faq"')) {
      continue
    }
    sqls.push(normalized)
  }
  return sqls.join('\n')
}

function applySqlToDb(targetDb, sql) {
  return new Promise((resolve, reject) => {
    if (fs.existsSync(targetDb)) {
      fs.rmSync(targetDb, { force: true })
    }
    fs.writeFileSync(targetDb, '')

    const db = new sqlite3.Database(targetDb)
    db.exec(`PRAGMA foreign_keys = OFF;${sql}`, function (err) {
      db.close()
      if (err) {
        reject(err)
        return
      }
      resolve()
    })
  })
}

async function main() {
  const sql = collectSql()
  if (!sql) {
    console.log('No migration SQL found')
    return
  }

  for (const targetDb of testDbs) {
    await applySqlToDb(targetDb, sql)
    console.log(`Applied migrations to ${targetDb}`)
  }
}

main().catch(error => {
  console.error('Error applying migrations to test databases', error)
  process.exit(1)
})
