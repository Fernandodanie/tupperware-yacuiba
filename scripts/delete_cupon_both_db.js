const sqlite3 = require('sqlite3').verbose();
const codes = ['MANUAL50'];
const dbPaths = ['prisma/prisma/dev.db', 'prisma/dev.db'];

async function run(){
  for (const dbPath of dbPaths) {
    const db = new sqlite3.Database(dbPath);
    console.log('\nOpening', dbPath);
    for (const code of codes) {
      await new Promise((res)=>{
        db.get('SELECT id,codigo FROM Cupon WHERE codigo = ? LIMIT 1', [code], (err,row)=>{
          if (err) { console.error('Error selecting cupon', err.message); return res() }
          if (!row) { console.log('No cupon', code, 'in', dbPath); return res() }
          db.run('DELETE FROM Cupon WHERE id = ?', [row.id], function(e){ if (e) console.error('Error deleting', e.message); else console.log('Deleted cupon', code, 'id', row.id, 'from', dbPath); res() })
        })
      })
    }
    db.close()
  }
}
run().catch(e=>{ console.error(e) })
