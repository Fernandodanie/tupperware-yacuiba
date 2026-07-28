const sqlite3 = require('sqlite3').verbose();

function check(dbPath) {
  const db = new sqlite3.Database(dbPath);
  console.log('\nChecking', dbPath);
  db.serialize(() => {
    db.get("SELECT id FROM Pedido WHERE id = 1", (e,row)=>{ if (e) console.error('Pedido check error', e.message); else console.log('Pedido id=1 exists:', !!row) });
    db.get("SELECT id FROM Producto WHERE nombre = ? LIMIT 1", ['Producto Cupón Test'], (e,row)=>{ if (e) console.error('Producto check error', e.message); else console.log('Producto Cupón Test exists:', !!row) });
    db.get("SELECT id FROM Cupon WHERE codigo = ? LIMIT 1", ['TEST20'], (e,row)=>{ if (e) console.error('Cupon check error', e.message); else console.log('Cupon TEST20 exists:', !!row) });
  });
  setTimeout(()=>{ db.close(); }, 300);
}

check('prisma/prisma/dev.db');
check('prisma/dev.db');
